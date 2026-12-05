package io.github.lystrosaurus.admin.system.user.infrastructure.query;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import io.github.lystrosaurus.admin.organization.employee.domain.acl.EmployeeQueryPort;
import io.github.lystrosaurus.admin.shared.domain.acl.Page;
import io.github.lystrosaurus.admin.shared.domain.acl.PageQuery;
import io.github.lystrosaurus.admin.shared.infrastructure.datascope.DataScopeHelper;
import io.github.lystrosaurus.admin.system.role.domain.acl.RoleQueryPort;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserQueryRepository;
import io.github.lystrosaurus.admin.system.user.domain.acl.UserRoleInfo;
import io.github.lystrosaurus.admin.system.user.domain.model.User;
import io.github.lystrosaurus.admin.system.user.domain.model.UserId;
import io.github.lystrosaurus.admin.system.user.infrastructure.converter.UserPoConverter;
import io.github.lystrosaurus.admin.system.user.infrastructure.persistence.mapper.UserMpMapper;
import io.github.lystrosaurus.admin.system.user.infrastructure.persistence.po.UserPO;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

/** 用户查询端口的 MyBatis-Plus 实现（读模型侧）。 */
@Repository
@RequiredArgsConstructor
public class UserQueryRepositoryImpl implements UserQueryRepository {

  private final UserMpMapper userMpMapper;
  private final RoleQueryPort roleQueryPort;
  private final UserPoConverter converter;
  private final DataScopeHelper dataScopeHelper;
  private final EmployeeQueryPort employeeQueryPort;

  @Override
  public Page<User> findPage(String username, String status, PageQuery pageQuery) {
    com.baomidou.mybatisplus.extension.plugins.pagination.Page<UserPO> mpPage =
        new com.baomidou.mybatisplus.extension.plugins.pagination.Page<>(
            pageQuery.pageNum(), pageQuery.pageSize());
    LambdaQueryWrapper<UserPO> wrapper = buildConditionWrapper(username, status);
    com.baomidou.mybatisplus.extension.plugins.pagination.Page<UserPO> result =
        userMpMapper.selectPage(mpPage, wrapper);
    List<User> records = result.getRecords().stream().map(converter::toDomain).toList();
    return new Page<>(records, result.getTotal(), pageQuery.pageNum(), pageQuery.pageSize());
  }

  @Override
  public long countByCondition(String username, String status) {
    return userMpMapper.selectCount(buildConditionWrapper(username, status));
  }

  @Override
  public List<UserRoleInfo> findRolesByUserId(UserId userId) {
    return roleQueryPort.findByUserId(userId.value()).stream()
        .map(
            role ->
                new UserRoleInfo(
                    role.id(),
                    role.code(),
                    role.name(),
                    role.description(),
                    role.status(),
                    role.dataScopeType()))
        .toList();
  }

  /**
   * 构建条件查询 Wrapper
   *
   * @param username 用户名（可选）
   * @param status 状态（可选）
   * @return LambdaQueryWrapper
   */
  private LambdaQueryWrapper<UserPO> buildConditionWrapper(String username, String status) {
    LambdaQueryWrapper<UserPO> wrapper = new LambdaQueryWrapper<>();

    if (StringUtils.hasText(username)) {
      wrapper.like(UserPO::getUsername, username);
    }

    if (StringUtils.hasText(status)) {
      wrapper.eq(UserPO::getStatus, status);
    }

    applyDataScope(wrapper);

    wrapper.orderByDesc(UserPO::getCreatedAt);
    return wrapper;
  }

  /**
   * 数据权限：非 ALL 范围时，仅展示绑定到可访问组织内员工的账号。
   *
   * <p>用户表无组织字段，经 employee.primary_org_id 间接收敛；无可访问组织或组织内无员工时返回空集（deny）。
   */
  private void applyDataScope(LambdaQueryWrapper<UserPO> wrapper) {
    Set<Long> orgIds = dataScopeHelper.getAccessibleOrgIds();
    if (orgIds == null) {
      return;
    }
    if (orgIds.isEmpty()) {
      wrapper.apply("1 = 0");
      return;
    }
    List<Long> employeeIds = employeeQueryPort.findIdsByOrgIds(orgIds);
    if (employeeIds.isEmpty()) {
      wrapper.apply("1 = 0");
      return;
    }
    wrapper.in(UserPO::getEmployeeId, employeeIds);
  }
}
