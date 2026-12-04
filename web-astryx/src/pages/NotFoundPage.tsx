import { Button, Center, Heading, Text, VStack } from '@astryxdesign/core'
import { useNavigate } from 'react-router-dom'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <Center height="100vh">
      <VStack gap={4} align="center">
        <Heading level={1}>页面不存在</Heading>
        <Text type="supporting" color="secondary">
          请检查地址是否正确，或返回仪表盘继续操作。
        </Text>
        <Button label="返回仪表盘" variant="primary" onClick={() => navigate('/dashboard')} />
      </VStack>
    </Center>
  )
}
