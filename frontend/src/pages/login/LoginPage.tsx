import { useState, type KeyboardEvent } from 'react';
import { Form, Input, Button, Checkbox, Typography, message } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import type { FormProps } from 'antd';
import './LoginPage.css';

const { Title, Text } = Typography;

/** 登录表单字段类型 */
interface LoginFormValues {
  username: string;
  password: string;
  remember: boolean;
}

/** 登录页面：用户名密码登录 */
const LoginPage = () => {
  const [form] = Form.useForm<LoginFormValues>();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);

  /** 回车提交：显式拦截默认行为后统一走表单校验，避免与原生隐式提交重复触发 */
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || loading) {
      return;
    }
    event.preventDefault();
    form.submit();
  };

  /** 表单提交：调用登录 API */
  const onFinish: FormProps<LoginFormValues>['onFinish'] = async (values) => {
    setLoading(true);
    try {
      await login(values.username, values.password);
      message.success('登录成功');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : '登录失败，请检查用户名和密码';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo 和标题 */}
        <div className="login-card__header">
          <div className="login-card__logo">AM</div>
          <Title level={4} style={{ margin: '8px 0 4px' }}>
            Admin Management
          </Title>
          <Text type="secondary">后台管理系统</Text>
        </div>

        {/* 登录表单 */}
        <Form<LoginFormValues>
          form={form}
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          onKeyDown={handleKeyDown}
          size="large"
          autoComplete="off"
        >
          <Form.Item
            name="username"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="用户名"
              allowClear
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="密码"
            />
          </Form.Item>

          <Form.Item>
            <div className="login-card__options">
              <Form.Item name="remember" valuePropName="checked" noStyle>
                <Checkbox>记住我</Checkbox>
              </Form.Item>
            </div>
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
            >
              登录
            </Button>
          </Form.Item>
        </Form>
      </div>
    </div>
  );
};

export default LoginPage;
