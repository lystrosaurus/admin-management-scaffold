package io.github.lystrosaurus.admin.file.infrastructure.storage;

import io.github.lystrosaurus.admin.file.domain.acl.FileStoragePort;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** 本地磁盘文件存储实现。 */
@Component
public class LocalFileStorageAdapter implements FileStoragePort {

  @Value("${file.storage.local-base-path:./uploads}")
  private String localBasePath;

  @Override
  public void write(String relativePath, Supplier<InputStream> content) throws IOException {
    Path targetPath = resolveSafely(relativePath);
    Files.createDirectories(targetPath.getParent());
    try (InputStream in = content.get()) {
      Files.copy(in, targetPath);
    }
  }

  @Override
  public Path resolve(String relativePath) {
    return resolveSafely(relativePath);
  }

  @Override
  public boolean existsReadable(Path path) {
    return Files.exists(path) && Files.isReadable(path);
  }

  @Override
  public void delete(String relativePath) throws IOException {
    Files.deleteIfExists(resolveSafely(relativePath));
  }

  /**
   * 将相对路径解析到存储根目录之内。
   *
   * <p>先 normalize 再做前缀校验，阻止 {@code ../} 或绝对路径形式的相对路径逃逸出存储根目录（路径穿越）。
   */
  private Path resolveSafely(String relativePath) {
    Path base = Paths.get(localBasePath).toAbsolutePath().normalize();
    Path target = base.resolve(relativePath).normalize();
    if (!target.startsWith(base)) {
      throw new IllegalArgumentException("非法文件路径: " + relativePath);
    }
    return target;
  }
}
