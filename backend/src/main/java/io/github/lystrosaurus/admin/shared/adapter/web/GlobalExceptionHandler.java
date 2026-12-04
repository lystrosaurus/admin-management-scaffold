package io.github.lystrosaurus.admin.shared.adapter.web;

import cn.dev33.satoken.exception.NotLoginException;
import cn.dev33.satoken.exception.NotPermissionException;
import cn.dev33.satoken.exception.NotRoleException;
import io.github.lystrosaurus.admin.shared.domain.exception.DomainException;
import io.github.lystrosaurus.admin.shared.kernel.exception.BusinessException;
import io.github.lystrosaurus.admin.shared.kernel.exception.ErrorCode;
import jakarta.validation.ConstraintViolationException;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** 全局异常处理器 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

  /** 处理业务异常（权限不足统一为 HTTP 403，其余保持 HTTP 200 + 业务码） */
  @ExceptionHandler(BusinessException.class)
  public ResponseEntity<ApiResponse<Void>> handleBusinessException(BusinessException e) {
    log.warn("业务异常: code={}, message={}", e.getCode(), e.getMessage());
    HttpStatus status = isPermissionDenied(e.getCode()) ? HttpStatus.FORBIDDEN : HttpStatus.OK;
    return ResponseEntity.status(status).body(ApiResponse.error(e.getCode(), e.getMessage()));
  }

  private boolean isPermissionDenied(int code) {
    return code == ErrorCode.PERMISSION_DENIED.getCode() || code == ErrorCode.AUTH_403.getCode();
  }

  /** 处理领域异常（DDD 四层化后由聚合/应用服务抛出，数值错误码与业务异常同契约） */
  @ExceptionHandler(DomainException.class)
  @ResponseStatus(HttpStatus.OK)
  public ApiResponse<Void> handleDomainException(DomainException e) {
    log.warn("领域异常: code={}, message={}", e.code(), e.getMessage());
    return ApiResponse.error(e.code(), e.getMessage());
  }

  /** 处理未登录异常（Sa-Token 拦截器在 /app/** 未携带有效 token 时抛出） */
  @ExceptionHandler(NotLoginException.class)
  @ResponseStatus(HttpStatus.UNAUTHORIZED)
  public ApiResponse<Void> handleNotLoginException(NotLoginException e) {
    log.warn("未登录: {}", e.getMessage());
    return ApiResponse.error(ErrorCode.AUTH_401);
  }

  /** 处理无权限 / 无角色异常 */
  @ExceptionHandler({NotPermissionException.class, NotRoleException.class})
  @ResponseStatus(HttpStatus.FORBIDDEN)
  public ApiResponse<Void> handleNotPermissionException(Exception e) {
    log.warn("无权限: {}", e.getMessage());
    return ApiResponse.error(ErrorCode.PERMISSION_DENIED);
  }

  /** 处理参数校验异常 */
  @ExceptionHandler(MethodArgumentNotValidException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleValidationException(MethodArgumentNotValidException e) {
    String message =
        e.getBindingResult().getFieldErrors().stream()
            .map(FieldError::getDefaultMessage)
            .collect(Collectors.joining(", "));
    log.warn("参数校验失败: {}", message);
    return ApiResponse.error(ErrorCode.SYSTEM_400.getCode(), message);
  }

  /** 处理绑定异常 */
  @ExceptionHandler(BindException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleBindException(BindException e) {
    String message =
        e.getBindingResult().getFieldErrors().stream()
            .map(FieldError::getDefaultMessage)
            .collect(Collectors.joining(", "));
    log.warn("参数绑定失败: {}", message);
    return ApiResponse.error(ErrorCode.SYSTEM_400.getCode(), message);
  }

  /** 处理不存在的接口 / 静态资源：应返回 404，而不是落到 500 */
  @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
  @ResponseStatus(HttpStatus.NOT_FOUND)
  public ApiResponse<Void> handleNotFound(Exception e) {
    log.warn("资源不存在: {}", e.getMessage());
    return ApiResponse.error(ErrorCode.SYSTEM_404);
  }

  /** 请求体无法解析（JSON 结构错误、类型不匹配等）：应返回 400，而不是 500 */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleNotReadable(HttpMessageNotReadableException e) {
    log.warn("请求体解析失败: {}", e.getMessage());
    return ApiResponse.error(ErrorCode.SYSTEM_400);
  }

  /** 请求参数类型不匹配（如非法时间、非法数字） */
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
    log.warn("参数类型不匹配: name={}, value={}", e.getName(), e.getValue());
    return ApiResponse.error(ErrorCode.SYSTEM_400.getCode(), "参数 " + e.getName() + " 格式不正确");
  }

  /** 缺少必填请求参数 */
  @ExceptionHandler(MissingServletRequestParameterException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleMissingParameter(MissingServletRequestParameterException e) {
    log.warn("缺少请求参数: {}", e.getParameterName());
    return ApiResponse.error(ErrorCode.SYSTEM_400.getCode(), "缺少参数 " + e.getParameterName());
  }

  /** 方法参数校验失败（@Validated + @Min/@Max/@NotEmpty 等） */
  @ExceptionHandler(HandlerMethodValidationException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleMethodValidation(HandlerMethodValidationException e) {
    String message =
        Stream.concat(
                e.getParameterValidationResults().stream()
                    .flatMap(result -> result.getResolvableErrors().stream()),
                e.getCrossParameterValidationResults().stream())
            .map(MessageSourceResolvable::getDefaultMessage)
            .filter(Objects::nonNull)
            .distinct()
            .collect(Collectors.joining(", "));
    log.warn("方法参数校验失败: {}", message);
    return ApiResponse.error(
        ErrorCode.SYSTEM_400.getCode(), message.isEmpty() ? "请求参数校验失败" : message);
  }

  /** 约束校验失败（如 Service 层 @Validated 触发的 ConstraintViolationException） */
  @ExceptionHandler(ConstraintViolationException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public ApiResponse<Void> handleConstraintViolation(ConstraintViolationException e) {
    String message =
        e.getConstraintViolations().stream()
            .map(violation -> violation.getMessage())
            .distinct()
            .collect(Collectors.joining(", "));
    log.warn("约束校验失败: {}", message);
    return ApiResponse.error(
        ErrorCode.SYSTEM_400.getCode(), message.isEmpty() ? "请求参数校验失败" : message);
  }

  /** 上传文件超过大小限制 */
  @ExceptionHandler(MaxUploadSizeExceededException.class)
  @ResponseStatus(HttpStatus.PAYLOAD_TOO_LARGE)
  public ApiResponse<Void> handleMaxUploadSize(MaxUploadSizeExceededException e) {
    log.warn("上传文件超过大小限制: {}", e.getMessage());
    return ApiResponse.error(ErrorCode.SYSTEM_413);
  }

  /** 数据完整性冲突（唯一键/外键约束） */
  @ExceptionHandler(DataIntegrityViolationException.class)
  @ResponseStatus(HttpStatus.CONFLICT)
  public ApiResponse<Void> handleDataIntegrityViolation(DataIntegrityViolationException e) {
    log.warn("数据完整性冲突: {}", e.getMostSpecificCause().getMessage());
    return ApiResponse.error(ErrorCode.DATA_INTEGRITY_VIOLATION);
  }

  /** 处理运行时异常 */
  @ExceptionHandler(RuntimeException.class)
  @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
  public ApiResponse<Void> handleRuntimeException(RuntimeException e) {
    log.error("运行时异常", e);
    return ApiResponse.error(ErrorCode.SYSTEM_500);
  }

  /** 处理所有其他异常 */
  @ExceptionHandler(Exception.class)
  @ResponseStatus(HttpStatus.INTERNAL_SERVER_ERROR)
  public ApiResponse<Void> handleException(Exception e) {
    log.error("系统异常", e);
    return ApiResponse.error(ErrorCode.SYSTEM_500);
  }
}
