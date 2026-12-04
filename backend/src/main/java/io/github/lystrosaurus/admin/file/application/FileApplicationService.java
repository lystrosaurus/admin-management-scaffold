package io.github.lystrosaurus.admin.file.application;

import io.github.lystrosaurus.admin.auth.domain.acl.TokenSessionPort;
import io.github.lystrosaurus.admin.file.application.vo.FileDownloadResponse;
import io.github.lystrosaurus.admin.file.application.vo.FileResponse;
import io.github.lystrosaurus.admin.file.application.command.FileUploadCommand;
import io.github.lystrosaurus.admin.file.domain.acl.FileRepository;
import io.github.lystrosaurus.admin.file.domain.acl.FileStoragePort;
import io.github.lystrosaurus.admin.file.domain.model.SysFile;
import io.github.lystrosaurus.admin.shared.application.vo.PageResult;
import io.github.lystrosaurus.admin.shared.domain.acl.Page;
import io.github.lystrosaurus.admin.shared.domain.acl.PageQuery;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/** 文件应用服务：编排文件上传/查询/下载/删除用例。 */
@Slf4j
@Service
@RequiredArgsConstructor
public class FileApplicationService {

  /**
   * 允许上传的扩展名白名单。
   *
   * <p>以扩展名而非客户端声明的 MIME 判定：MIME 完全由客户端决定，不可信。白名单只放业务需要的图片与办公文档， 排除可执行/脚本类扩展名。
   */
  private static final Set<String> ALLOWED_EXTENSIONS =
      Set.of(
          "png", "jpg", "jpeg", "gif", "bmp", "webp",
          "pdf", "txt", "csv", "md", "json", "xml",
          "doc", "docx", "xls", "xlsx", "ppt", "pptx",
          "zip", "rar", "7z");

  private final FileRepository fileRepository;
  private final FileStoragePort fileStoragePort;
  private final TokenSessionPort tokenSessionPort;

  /** 上传文件并落库元数据（上传人取当前会话用户，不信任入参）。 */
  @Transactional(rollbackFor = Exception.class)
  public FileResponse upload(FileUploadCommand command, String bizType) {
    if (command == null || command.size() == 0) {
      throw new BusinessException(ErrorCode.FILE_UPLOAD_FAILED);
    }

    String originalName = command.originalName();
    String ext = parseExt(originalName);
    if (!ALLOWED_EXTENSIONS.contains(ext)) {
      throw new BusinessException(ErrorCode.FILE_TYPE_NOT_SUPPORTED);
    }
    String storedName = UUID.randomUUID() + "." + ext;

    try {
      fileStoragePort.write(storedName, command.content());
    } catch (IOException | UncheckedIOException e) {
      log.error("文件写入失败: {}", storedName, e);
      throw new BusinessException(ErrorCode.FILE_UPLOAD_FAILED);
    }

    String md5 = computeMd5(command.content());

    SysFile file =
        new SysFile(
            null,
            originalName,
            storedName,
            storedName,
            ext,
            command.contentType(),
            command.size(),
            md5,
            tokenSessionPort.currentUserId(),
            StringUtils.hasText(bizType) ? bizType : "default",
            "NORMAL",
            null,
            null);

    return toResponse(fileRepository.save(file));
  }

  /** 条件分页查询文件 */
  public PageResult<FileResponse> list(String filename, String bizType, int page, int size) {
    Page<SysFile> result = fileRepository.findPage(filename, bizType, PageQuery.of(page, size));
    List<FileResponse> responses = result.records().stream().map(this::toResponse).toList();
    return new PageResult<>(responses, result.total(), result.pageNum(), result.pageSize());
  }

  /** 获取文件详情 */
  public FileResponse get(Long id) {
    return toResponse(findOrThrow(id));
  }

  /** 逻辑删除文件并删除物理文件 */
  @Transactional(rollbackFor = Exception.class)
  public void delete(Long id) {
    SysFile file = findOrThrow(id);
    fileRepository.logicDelete(id);
    deletePhysicalFile(file.path());
  }

  /** 下载文件，返回文件载体给 Controller */
  public FileDownloadResponse download(Long id) {
    SysFile file = findOrThrow(id);
    Path physical = fileStoragePort.resolve(file.path());
    if (!fileStoragePort.existsReadable(physical)) {
      throw new BusinessException(ErrorCode.FILE_NOT_READABLE);
    }
    return new FileDownloadResponse(physical, file.originalName(), file.sizeBytes());
  }

  /** 根据MD5查找已存在文件(用于秒传判断) */
  public Optional<FileResponse> findByMd5(String md5) {
    return fileRepository.findByMd5(md5).map(this::toResponse);
  }

  private SysFile findOrThrow(Long id) {
    return fileRepository
        .findById(id)
        .orElseThrow(() -> new BusinessException(ErrorCode.FILE_NOT_FOUND));
  }

  private void deletePhysicalFile(String relativePath) {
    if (!StringUtils.hasText(relativePath)) {
      return;
    }
    try {
      fileStoragePort.delete(relativePath);
    } catch (IOException e) {
      log.warn("物理文件删除失败: {}", relativePath, e);
    }
  }

  private String parseExt(String filename) {
    if (!StringUtils.hasText(filename) || !filename.contains(".")) {
      return "";
    }
    int idx = filename.lastIndexOf('.');
    String ext = filename.substring(idx + 1);
    return ext.toLowerCase(java.util.Locale.ROOT);
  }

  private String computeMd5(Supplier<InputStream> content) {
    try {
      MessageDigest digest = MessageDigest.getInstance("MD5");
      try (InputStream in = content.get()) {
        byte[] buffer = new byte[8192];
        int read;
        while ((read = in.read(buffer)) != -1) {
          digest.update(buffer, 0, read);
        }
      }
      return HexFormat.of().formatHex(digest.digest());
    } catch (IOException | NoSuchAlgorithmException | UncheckedIOException e) {
      log.warn("计算文件MD5失败", e);
      return null;
    }
  }

  private FileResponse toResponse(SysFile file) {
    return new FileResponse(
        file.id(),
        file.originalName(),
        file.storedName(),
        file.ext(),
        file.mimeType(),
        file.sizeBytes(),
        file.md5(),
        file.uploaderId(),
        file.bizType(),
        file.status(),
        file.createdAt());
  }
}
