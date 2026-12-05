package io.github.lystrosaurus.admin.shared.adapter.web.util;

import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 客户端 IP 获取工具。
 *
 * <p>安全约束：只有在请求的直连地址（{@code remoteAddr}）属于受信代理网段时，才解析 {@code X-Forwarded-For} / {@code
 * X-Real-IP}；否则一律使用 {@code remoteAddr}，避免调用方伪造代理头绕过限流或污染审计日志。
 *
 * <p>受信代理网段通过 {@code app.web.trusted-proxies} 配置（逗号分隔，支持 {@code 10.0.0.0/8} 形式与精确
 * IP），默认空表示不信任任何代理头。
 */
@Component
public class ClientIpUtil {

  private final List<String> trustedProxies;

  public ClientIpUtil(@Value("${app.web.trusted-proxies:}") String trustedProxies) {
    this.trustedProxies =
        Arrays.stream(trustedProxies.split(","))
            .map(String::trim)
            .filter(value -> !value.isEmpty())
            .toList();
  }

  /**
   * 解析客户端真实 IP。
   *
   * @param request HTTP 请求
   * @return 客户端 IP（无法判定时退化为直连地址）
   */
  public String getClientIp(HttpServletRequest request) {
    String remoteAddr = request.getRemoteAddr();
    if (!isTrustedProxy(remoteAddr)) {
      return remoteAddr;
    }

    List<String> chain = forwardedChain(request);
    if (chain.isEmpty()) {
      return remoteAddr;
    }
    // 从右向左跳过受信代理，第一个不可信地址即客户端
    for (int i = chain.size() - 1; i >= 0; i--) {
      String candidate = chain.get(i);
      if (!isTrustedProxy(candidate)) {
        return candidate;
      }
    }
    return chain.get(0);
  }

  /** 读取代理链路（仅受信代理场景调用） */
  private List<String> forwardedChain(HttpServletRequest request) {
    String forwardedFor = request.getHeader("X-Forwarded-For");
    if (isEmptyOrUnknown(forwardedFor)) {
      String realIp = request.getHeader("X-Real-IP");
      if (isEmptyOrUnknown(realIp)) {
        return List.of();
      }
      return List.of(realIp.trim());
    }
    List<String> chain = new ArrayList<>();
    for (String hop : forwardedFor.split(",")) {
      String value = hop.trim();
      if (!isEmptyOrUnknown(value)) {
        chain.add(value);
      }
    }
    return chain;
  }

  private boolean isTrustedProxy(String ip) {
    if (isEmptyOrUnknown(ip)) {
      return false;
    }
    for (String rule : trustedProxies) {
      if (rule.contains("/") ? matchesCidr(ip, rule) : rule.equals(ip)) {
        return true;
      }
    }
    return false;
  }

  /** IPv4 CIDR 匹配；IPv6 仅支持精确匹配（配置为 /128 时退化为精确匹配） */
  private boolean matchesCidr(String ip, String cidr) {
    String[] parts = cidr.split("/");
    if (parts.length != 2) {
      return false;
    }
    byte[] address = toIpv4(ip);
    byte[] network = toIpv4(parts[0]);
    if (address == null || network == null) {
      return ip.equals(parts[0]);
    }
    int prefix;
    try {
      prefix = Integer.parseInt(parts[1].trim());
    } catch (NumberFormatException e) {
      return false;
    }
    if (prefix < 0 || prefix > 32) {
      return false;
    }
    int mask = prefix == 0 ? 0 : 0xFFFFFFFF << (32 - prefix);
    return (toInt(address) & mask) == (toInt(network) & mask);
  }

  private byte[] toIpv4(String ip) {
    String[] parts = ip.split("\\.");
    if (parts.length != 4) {
      return null;
    }
    byte[] bytes = new byte[4];
    try {
      for (int i = 0; i < 4; i++) {
        int value = Integer.parseInt(parts[i]);
        if (value < 0 || value > 255) {
          return null;
        }
        bytes[i] = (byte) value;
      }
    } catch (NumberFormatException e) {
      return null;
    }
    return bytes;
  }

  private int toInt(byte[] bytes) {
    return ((bytes[0] & 0xFF) << 24)
        | ((bytes[1] & 0xFF) << 16)
        | ((bytes[2] & 0xFF) << 8)
        | (bytes[3] & 0xFF);
  }

  private static boolean isEmptyOrUnknown(String ip) {
    return ip == null || ip.isEmpty() || "unknown".equalsIgnoreCase(ip);
  }
}
