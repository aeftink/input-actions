import { PlusIcon } from '@radix-ui/react-icons';
import { Box, Button, Card, Checkbox, Flex, Grid, Heading, Select, Text, TextField } from '@radix-ui/themes';
import { Action, useExecuteActions, useStore } from '@input-actions/core';
import type { AppStore, Notification } from '../store';
import { createSampleProjectActions } from '../store/projectActions';

function UserDashboard() {
  // Dashboard reads two slices — split so project-only or notification-only
  // updates don't re-render the user profile section.
  const user = useStore<AppStore, AppStore['user']>((s) => s.user);
  const ui = useStore<AppStore, AppStore['ui']>((s) => s.ui);
  const projectCount = useStore<AppStore, number>((s) => s.projects.items.length);
  const exec = useExecuteActions();
  const actions = (list: Action[]) => () => exec(list);

  const handleProfileUpdate = () => {
    const timestamp = new Date().toISOString();

    // Demonstrate batch actions with Redux
    actions([
      ['action/batch', [
        ['action/increment', ['user', 'stats', 'loginCount'], 1],
        ['action/save', ['user', 'stats', 'lastLogin'], timestamp],
        ['action/push', ['ui', 'notifications'], {
          id: Date.now().toString(),
          type: 'success',
          message: 'Profile updated successfully!',
          timestamp,
          read: false
        }]
      ]]
    ])();
  };

  const quickActions = [
    {
      icon: '🏗️',
      label: 'Create Project',
      // Same actions as the Projects tab's button, then show the new project.
      action: () => actions([
        ...createSampleProjectActions(),
        ['action/save', ['ui', 'activeTab'], 'projects']
      ])()
    },
    {
      icon: '📊',
      label: 'View Reports',
      action: () => actions([
        ['action/save', ['ui', 'activeTab'], 'projects']
      ])()
    },
    {
      icon: '⚙️',
      label: 'Settings',
      action: () => actions([
        ['action/toggle', ['ui', 'sidebarOpen']]
      ])()
    }
  ];

  return (
    <Box>
      <Box mb="6">
        <Heading size="8" mb="2">📊 Dashboard</Heading>
        <Text size="4" color="gray">Welcome back! Here's your project overview with Redux state management.</Text>
      </Box>

      <Grid columns={{ initial: '1', md: '2' }} gap="6">
        {/* User Profile Card */}
        <Card size="3">
          <Heading size="5" mb="4">👤 User Profile</Heading>

          <Flex direction="column" gap="4">
            <Box>
              <Text as="label" size="2" weight="medium" mb="2">Name</Text>
              <TextField.Root
                value={user.profile.name}
                placeholder="Enter your name"
                onChange={(e) => actions([
                  ['action/save', ['user', 'profile', 'name'], e.target.value]
                ])()}
              />
            </Box>

            <Box>
              <Text as="label" size="2" weight="medium" mb="2">Email</Text>
              <TextField.Root
                type="email"
                value={user.profile.email}
                placeholder="Enter your email"
                onChange={(e) => actions([
                  ['action/save', ['user', 'profile', 'email'], e.target.value]
                ])()}
              />
            </Box>

            <Box>
              <Text as="label" size="2" weight="medium" mb="2">Role</Text>
              <Select.Root
                value={user.profile.role}
                onValueChange={(value) => actions([
                  ['action/save', ['user', 'profile', 'role'], value]
                ])()}
              >
                <Select.Trigger />
                <Select.Content>
                  <Select.Item value="guest">👥 Guest</Select.Item>
                  <Select.Item value="user">👤 User</Select.Item>
                  <Select.Item value="admin">👑 Admin</Select.Item>
                </Select.Content>
              </Select.Root>
            </Box>

            <Box pt="4" style={{ borderTop: '1px solid var(--gray-6)' }}>
              <Heading size="3" mb="3">🎛️ Preferences</Heading>

              <Flex direction="column" gap="3">
                <Text as="label" size="2">
                  <Flex align="center" gap="2">
                    <Checkbox
                      checked={user.profile.preferences.notifications}
                      onCheckedChange={() => actions([
                        ['action/toggle', ['user', 'profile', 'preferences', 'notifications']]
                      ])()}
                    />
                    Enable notifications
                  </Flex>
                </Text>

                <Box>
                  <Text as="label" size="2" weight="medium" mb="2">Language</Text>
                  <Select.Root
                    value={user.profile.preferences.language}
                    onValueChange={(value) => actions([
                      ['action/save', ['user', 'profile', 'preferences', 'language'], value]
                    ])()}
                  >
                    <Select.Trigger />
                    <Select.Content>
                      <Select.Item value="en">🇺🇸 English</Select.Item>
                      <Select.Item value="es">🇪🇸 Spanish</Select.Item>
                      <Select.Item value="fr">🇫🇷 French</Select.Item>
                      <Select.Item value="de">🇩🇪 German</Select.Item>
                    </Select.Content>
                  </Select.Root>
                </Box>
              </Flex>
            </Box>

            <Button onClick={handleProfileUpdate} size="3">
              💾 Update Profile
            </Button>
          </Flex>
        </Card>

        {/* Stats Card */}
        <Card size="3">
          <Heading size="5" mb="4">📈 Your Stats</Heading>

          <Grid columns="2" gap="4">
            <Card variant="surface">
              <Flex direction="column" align="center" gap="2">
                <Text size="6" weight="bold" color="violet">{user.stats.loginCount}</Text>
                <Text size="2" color="gray">Logins</Text>
                <Button
                  size="1"
                  variant="ghost"
                  onClick={actions([
                    ['action/increment', ['user', 'stats', 'loginCount'], 1]
                  ])}
                >
                  <PlusIcon />
                </Button>
              </Flex>
            </Card>

            <Card variant="surface">
              <Flex direction="column" align="center" gap="2">
                <Text size="6" weight="bold" color="blue">{projectCount}</Text>
                <Text size="2" color="gray">Projects</Text>
              </Flex>
            </Card>

            <Card variant="surface">
              <Flex direction="column" align="center" gap="2">
                <Text size="6" weight="bold" color="green">{user.stats.tasksCompleted}</Text>
                <Text size="2" color="gray">Tasks Done</Text>
                <Button
                  size="1"
                  variant="ghost"
                  onClick={actions([
                    ['action/increment', ['user', 'stats', 'tasksCompleted'], 1]
                  ])}
                >
                  <PlusIcon />
                </Button>
              </Flex>
            </Card>

            <Card variant="surface">
              <Flex direction="column" align="center" gap="2">
                <Text size="3" weight="bold" color="gray">
                  {user.stats.lastLogin ?
                    new Date(user.stats.lastLogin).toLocaleDateString() : 'Never'
                  }
                </Text>
                <Text size="2" color="gray">Last Login</Text>
              </Flex>
            </Card>
          </Grid>
        </Card>

        {/* Quick Actions */}
        <Card size="3">
          <Heading size="5" mb="4">⚡ Quick Actions</Heading>
          <Flex direction="column" gap="3">
            {quickActions.map((action, index) => (
              <Button
                key={index}
                variant="soft"
                onClick={action.action}
                style={{ justifyContent: 'flex-start' }}
              >
                <Text mr="2">{action.icon}</Text>
                {action.label}
              </Button>
            ))}
          </Flex>
        </Card>

        {/* Recent Notifications */}
        <Card size="3">
          <Flex align="center" justify="between" mb="4">
            <Heading size="5">🔔 Recent Notifications</Heading>
            <Button
              size="1"
              variant="soft"
              color="red"
              onClick={actions([
                ['action/save', ['ui', 'notifications'], []]
              ])}
              disabled={ui.notifications.length === 0}
            >
              🗑️ Clear All
            </Button>
          </Flex>

          <Box style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {ui.notifications.length === 0 ? (
              <Text size="2" color="gray" style={{ fontStyle: 'italic' }}>
                No notifications yet
              </Text>
            ) : (
              <Flex direction="column" gap="2">
                {ui.notifications
                  .slice(-5)
                  .reverse()
                  .map((notification: Notification) => (
                    <Card
                      key={notification.id}
                      variant="surface"
                      style={{
                        borderLeft: `4px solid var(--${
                          notification.type === 'success' ? 'green' :
                          notification.type === 'error' ? 'red' :
                          notification.type === 'warning' ? 'yellow' : 'blue'
                        }-9)`
                      }}
                    >
                      <Flex align="center" justify="between">
                        <Box>
                          <Text
                            size="2"
                            weight={notification.read ? "regular" : "medium"}
                          >
                            {notification.message}
                          </Text>
                          <Text size="1" color="gray" mt="1">
                            {new Date(notification.timestamp).toLocaleTimeString()}
                          </Text>
                        </Box>
                        {!notification.read && (
                          <Button
                            size="1"
                            variant="ghost"
                            onClick={actions([
                              ['action/save', ['ui', 'notifications'],
                                ui.notifications.map((n: Notification) =>
                                  n.id === notification.id ? { ...n, read: true } : n
                                )
                              ]
                            ])}
                          >
                            ✓
                          </Button>
                        )}
                      </Flex>
                    </Card>
                  ))
                }
              </Flex>
            )}
          </Box>
        </Card>

        {/* Redux State Demo */}
        <Card size="3" style={{ gridColumn: 'span 2' }}>
          <Heading size="5" mb="4">🔧 Redux State Demo</Heading>
          <Text size="3" mb="4" color="gray">
            These actions demonstrate Redux integration with useStore + useExecuteActions:
          </Text>

          <Flex gap="3" wrap="wrap">
            <Button
              onClick={actions([
                ['action/save', ['user', 'profile', 'name'], 'Redux User'],
                ['action/save', ['user', 'profile', 'email'], 'redux@example.com'],
                ['action/save', ['user', 'profile', 'role'], 'admin']
              ])}
              variant="soft"
              color="violet"
            >
              🎭 Set Demo User
            </Button>

            <Button
              onClick={actions([
                ['action/reset', ['user', 'profile']]
              ])}
              variant="soft"
              color="gray"
            >
              🔄 Reset Profile
            </Button>

            <Button
              onClick={actions([
                ['action/batch', [
                  ['action/increment', ['user', 'stats', 'projectsCreated'], 5],
                  ['action/increment', ['user', 'stats', 'tasksCompleted'], 20],
                  ['action/save', ['user', 'stats', 'lastLogin'], new Date().toISOString()]
                ]]
              ])}
              variant="soft"
              color="green"
            >
              📊 Boost Stats
            </Button>
          </Flex>

          <Box mt="4" p="3" style={{ background: 'var(--violet-2)', borderRadius: 'var(--radius-2)' }}>
            <Text size="2">
              💡 <strong>Tip:</strong> Open Redux DevTools to see all actions being dispatched!
            </Text>
          </Box>
        </Card>
      </Grid>
    </Box>
  );
}

export default UserDashboard;
