import { PlayIcon, TrashIcon } from '@radix-ui/react-icons';
import { Badge, Box, Button, Card, Code, Flex, Grid, Heading, ScrollArea, Text, TextArea } from '@radix-ui/themes';
import { Action, useExecuteActions, useStore } from '@input-actions/core';
import { useState } from 'react';
import type { AppStore } from '../store';

function DevTools() {
  // Each readout narrows to its own slice — adding a project doesn't
  // re-render the tasks count and vice versa. The action-execution UI
  // doesn't read state at all; it just dispatches.
  const projectCount = useStore<AppStore, number>((s) => s.projects.items.length);
  const taskCount = useStore<AppStore, number>((s) => s.tasks.items.length);
  const notificationCount = useStore<AppStore, number>(
    (s) => s.ui.notifications.length,
  );
  const loginCount = useStore<AppStore, number>((s) => s.user.stats.loginCount);
  const exec = useExecuteActions();
  const actions = (list: Action[]) => () => exec(list);
  const [actionHistory, setActionHistory] = useState<string[]>([]);
  const [customAction, setCustomAction] = useState('');

  // Test actions for demonstration
  const testActions = [
    {
      name: 'Simple Save',
      description: 'Save a value to user name',
      action: () => {
        const timestamp = Date.now();
        logAction(`save(['user', 'profile', 'name'], 'Test User ${timestamp}')`);
        actions([
          ['action/save', ['user', 'profile', 'name'], `Test User ${timestamp}`]
        ])();
      }
    },
    {
      name: 'Toggle Sidebar',
      description: 'Toggle the sidebar visibility',
      action: () => {
        logAction(`toggle(['ui', 'sidebarOpen'])`);
        actions([
          ['action/toggle', ['ui', 'sidebarOpen']]
        ])();
      }
    },
    {
      name: 'Increment Counter',
      description: 'Increment login count by 5',
      action: () => {
        logAction(`increment(['user', 'stats', 'loginCount'], 5)`);
        actions([
          ['action/increment', ['user', 'stats', 'loginCount'], 5]
        ])();
      }
    },
    {
      name: 'Batch Operations',
      description: 'Multiple actions in one batch',
      action: () => {
        logAction('batch([save, increment, push])');
        actions([
          ['action/batch', [
            ['action/save', ['user', 'profile', 'email'], 'batch@test.com'],
            ['action/increment', ['user', 'stats', 'tasksCompleted'], 3],
            ['action/push', ['ui', 'notifications'], {
              id: Date.now().toString(),
              type: 'info',
              message: 'Batch operation completed!',
              timestamp: new Date().toISOString(),
              read: false
            }]
          ]]
        ])();
      }
    },
    {
      name: 'Complex Nested Update',
      description: 'Update deeply nested preferences',
      action: () => {
        logAction(`save(['user', 'profile', 'preferences', 'theme'], 'auto')`);
        actions([
          ['action/save', ['user', 'profile', 'preferences', 'theme'], 'auto']
        ])();
      }
    },
    {
      name: 'Array Manipulation',
      description: 'Add and remove projects',
      action: () => {
        const newProject = {
          id: `test-${Date.now()}`,
          name: 'DevTools Test Project',
          description: 'Created from DevTools for testing',
          status: 'planning' as const,
          priority: 'medium' as const,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ['test', 'devtools'],
          progress: 25
        };

        logAction(`push(['projects', 'items'], newProject)`);
        actions([
          ['action/push', ['projects', 'items'], newProject]
        ])();
      }
    },
    {
      name: 'Reset Section',
      description: 'Reset user profile to initial state',
      action: () => {
        logAction(`reset(['user', 'profile'])`);
        actions([
          ['action/reset', ['user', 'profile']]
        ])();
      }
    }
  ];

  const logAction = (actionName: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setActionHistory(prev => [...prev, `[${timestamp}] ${actionName}`]);
  };

  const executeCustomAction = () => {
    if (!customAction.trim()) return;

    try {
      // Parse the custom action string as JSON
      const parsedAction = JSON.parse(customAction);
      logAction(`custom: ${customAction}`);
      actions([parsedAction])();
      setCustomAction('');
    } catch (error) {
      alert(`Invalid action format: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const clearHistory = () => {
    setActionHistory([]);
  };

  return (
    <Box>
      <Box mb="6">
        <Heading size="8" mb="2">🛠️ Redux DevTools</Heading>
        <Text size="4" color="gray">
          Test Redux integration with input-actions. Actions are dispatched to Redux store and visible in Redux DevTools.
        </Text>
      </Box>

      <Grid columns={{ initial: '1', lg: '2' }} gap="6">
        {/* Test Actions */}
        <Card size="3">
          <Heading size="5" mb="4">🧪 Test Actions</Heading>
          <Text size="3" color="gray" mb="4">
            Click these buttons to test different action types with Redux:
          </Text>

          <Flex direction="column" gap="3">
            {testActions.map((test, index) => (
              <Card key={index} variant="surface">
                <Flex direction="column" gap="2">
                  <Button
                    onClick={test.action}
                    variant="soft"
                    style={{ justifyContent: 'flex-start' }}
                  >
                    <PlayIcon />
                    {test.name}
                  </Button>
                  <Text size="2" color="gray">
                    {test.description}
                  </Text>
                </Flex>
              </Card>
            ))}
          </Flex>
        </Card>

        {/* Custom Action */}
        <Card size="3">
          <Heading size="5" mb="4">⚙️ Custom Action</Heading>
          <Text size="3" color="gray" mb="4">
            Write a custom action in JSON format:
          </Text>

          <Flex direction="column" gap="3">
            <TextArea
              value={customAction}
              onChange={(e) => setCustomAction(e.target.value)}
              placeholder={`Example:
["action/save", ["user", "profile", "name"], "Custom Name"]

or

["action/batch", [
  ["action/save", ["test"], "value"],
  ["action/increment", ["counter"], 1]
]]`}
              rows={8}
              style={{ fontFamily: 'monospace', fontSize: '13px' }}
            />

            <Flex gap="2">
              <Button
                onClick={executeCustomAction}
                disabled={!customAction.trim()}
                variant="solid"
              >
                <PlayIcon />
                Execute Action
              </Button>

              <Button
                onClick={() => setCustomAction('')}
                variant="soft"
                color="gray"
              >
                Clear
              </Button>
            </Flex>
          </Flex>
        </Card>

        {/* Action History */}
        <Card size="3">
          <Flex align="center" justify="between" mb="4">
            <Heading size="5">📜 Action History</Heading>
            <Flex align="center" gap="3">
              <Badge variant="soft" color="gray">
                {actionHistory.length} actions logged
              </Badge>
              <Button
                onClick={clearHistory}
                disabled={actionHistory.length === 0}
                variant="soft"
                color="red"
                size="1"
              >
                <TrashIcon />
              </Button>
            </Flex>
          </Flex>

          <ScrollArea style={{ height: '300px' }}>
            {actionHistory.length === 0 ? (
              <Text size="2" color="gray" style={{ fontStyle: 'italic' }}>
                No actions logged yet. Try clicking a test action!
              </Text>
            ) : (
              <Flex direction="column" gap="1">
                {actionHistory.slice(-20).reverse().map((action, index) => (
                  <Code key={index} variant="soft" size="1" style={{ display: 'block', padding: '4px 8px' }}>
                    {action}
                  </Code>
                ))}
              </Flex>
            )}
          </ScrollArea>
        </Card>

        {/* Redux Info */}
        <Card size="3">
          <Heading size="5" mb="4">🔧 Redux Integration Info</Heading>

          <Flex direction="column" gap="4">
            <Box>
              <Heading size="3" mb="2">📊 Current State Size</Heading>
              <Flex direction="column" gap="1">
                <Text size="2">Projects: <Badge variant="soft">{projectCount}</Badge></Text>
                <Text size="2">Tasks: <Badge variant="soft">{taskCount}</Badge></Text>
                <Text size="2">Notifications: <Badge variant="soft">{notificationCount}</Badge></Text>
                <Text size="2">User Login Count: <Badge variant="soft">{loginCount}</Badge></Text>
              </Flex>
            </Box>

            <Box>
              <Heading size="3" mb="2">🚀 Features Demonstrated</Heading>
              <Flex direction="column" gap="1">
                <Text size="2">✅ useStore + useExecuteActions hooks</Text>
                <Text size="2">✅ Redux Toolkit integration</Text>
                <Text size="2">✅ Batch actions</Text>
                <Text size="2">✅ Nested state updates</Text>
                <Text size="2">✅ Array manipulation</Text>
                <Text size="2">✅ Redux DevTools support</Text>
              </Flex>
            </Box>

            <Box p="3" style={{ background: 'var(--violet-2)', borderRadius: 'var(--radius-2)' }}>
              <Heading size="3" mb="2">🛠️ Redux DevTools</Heading>
              <Text size="2" mb="2">
                Open your browser's Redux DevTools to see all dispatched actions.
                Each input-action is converted to a Redux action with type{' '}
                <Code variant="soft">inputActions/executeAction</Code>.
              </Text>

              <Text size="2" weight="medium" mb="1">💡 Tips:</Text>
              <Flex direction="column" gap="1">
                <Text size="2">• Use the time-travel debugging</Text>
                <Text size="2">• Inspect action payloads</Text>
                <Text size="2">• Monitor state changes</Text>
                <Text size="2">• Export/import state snapshots</Text>
              </Flex>
            </Box>
          </Flex>
        </Card>

        {/* Performance Metrics */}
        <Card size="3" style={{ gridColumn: 'span 2' }}>
          <Heading size="5" mb="4">⚡ Performance Demo</Heading>
          <Text size="3" color="gray" mb="4">
            Test performance with bulk operations:
          </Text>

          <Flex gap="3" wrap="wrap">
            <Button
              onClick={() => {
                const start = performance.now();
                const actions_list: Action[] = [];

                // Create 100 projects at once
                for (let i = 0; i < 100; i++) {
                  actions_list.push([
                    'action/push',
                    ['projects', 'items'],
                    {
                      id: `bulk-${Date.now()}-${i}`,
                      name: `Bulk Project ${i + 1}`,
                      description: `Generated project ${i + 1}`,
                      status: 'planning',
                      priority: 'low',
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                      tags: ['bulk', 'performance'],
                      progress: Math.floor(Math.random() * 100)
                    }
                  ]);
                }

                actions([['action/batch', actions_list]])();

                const end = performance.now();
                logAction(`bulk-create-100-projects (${(end - start).toFixed(2)}ms)`);
              }}
              variant="soft"
              color="blue"
            >
              🏗️ Create 100 Projects
            </Button>

            <Button
              onClick={() => {
                const start = performance.now();
                actions([
                  ['action/save', ['projects', 'items'], []]
                ])();
                const end = performance.now();
                logAction(`clear-all-projects (${(end - start).toFixed(2)}ms)`);
              }}
              variant="soft"
              color="red"
            >
              🗑️ Clear All Projects
            </Button>
          </Flex>
        </Card>
      </Grid>
    </Box>
  );
}

export default DevTools;
