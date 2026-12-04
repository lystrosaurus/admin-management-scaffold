package io.github.lystrosaurus.admin.file.application.vo;

import java.nio.file.Path;

/**
 * 文件下载载体
 *
 * <p>应用服务返回此对象，由 Controller 构建 {@code ResponseEntity<InputStreamResource>} 输出文件流。
 *
 * <p>不含 MIME 类型：下载统一以 {@code application/octet-stream} 输出，避免把上传时客户端声明的类型透传给浏览器（若改为
 * inline 展示会形成存储型 XSS 面）。
 *
 * @param path 物理文件绝对路径
 * @param originalName 下载时的文件名
 * @param sizeBytes 文件大小(字节)
 */
public record FileDownloadResponse(Path path, String originalName, long sizeBytes) {}
