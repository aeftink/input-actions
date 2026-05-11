import { PlusIcon, TrashIcon } from '@radix-ui/react-icons';
import { Badge, Box, Button, Card, Flex, Grid, Heading, Progress, Select, Slider, Text } from '@radix-ui/themes';
import { Action, useExecuteActions, useStore } from 'input-actions';
import type { AppStore, Project } from '../store';

function ProjectManagement() {
  const state = useStore<AppStore>();
  const exec = useExecuteActions();
  const actions = (list: Action[]) => () => exec(list);

  const createSampleProject = () => {
    const newProject: Project = {
      id: Date.now().toString(),
      name: 'Sample Project',
      description: 'A sample project created with Redux actions',
      status: 'planning',
      priority: 'medium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: ['sample', 'redux'],
      progress: 0
    };

    actions([
      ['action/batch', [
        ['action/push', ['projects', 'items'], newProject],
        ['action/increment', ['user', 'stats', 'projectsCreated'], 1],
        ['action/push', ['ui', 'notifications'], {
          id: Date.now().toString() + '_notif',
          type: 'success',
          message: `Project "${newProject.name}" created successfully!`,
          timestamp: new Date().toISOString(),
          read: false
        }]
      ]]
    ])();
  };

  const updateProjectStatus = (projectId: string, newStatus: Project['status']) => {
    actions([
      ['action/save', ['projects', 'items'],
        state.projects.items.map((project: Project) =>
          project.id === projectId
            ? { ...project, status: newStatus, updatedAt: new Date().toISOString() }
            : project
        )
      ]
    ])();
  };

  const deleteProject = (projectId: string) => {
    const project = state.projects.items.find((p: Project) => p.id === projectId);
    actions([
      ['action/batch', [
        ['action/save', ['projects', 'items'],
          state.projects.items.filter((p: Project) => p.id !== projectId)
        ],
        ['action/push', ['ui', 'notifications'], {
          id: Date.now().toString(),
          type: 'info',
          message: `Project "${project?.name}" deleted`,
          timestamp: new Date().toISOString(),
          read: false
        }]
      ]]
    ])();
  };

  const updateProgress = (projectId: string, progress: number) => {
    actions([
      ['action/save', ['projects', 'items'],
        state.projects.items.map((project: Project) =>
          project.id === projectId
            ? { ...project, progress, updatedAt: new Date().toISOString() }
            : project
        )
      ]
    ])();
  };

  // Filter and sort projects
  const filteredProjects = state.projects.items
    .filter((project: Project) => {
      if (state.projects.filter !== 'all' && project.status !== state.projects.filter) {
        return false;
      }
      if (state.projects.searchQuery) {
        const query = state.projects.searchQuery.toLowerCase();
        return (
          project.name.toLowerCase().includes(query) ||
          project.description.toLowerCase().includes(query) ||
          project.tags.some((tag: string) => tag.toLowerCase().includes(query))
        );
      }
      return true;
    })
    .sort((a: Project, b: Project) => {
      switch (state.projects.sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'createdAt':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'updatedAt':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'priority':
          const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        default:
          return 0;
      }
    });

  const statusOptions = [
    { value: 'all', label: 'All Projects', count: state.projects.items.length, color: 'gray' },
    { value: 'planning', label: 'Planning', count: state.projects.items.filter((p: Project) => p.status === 'planning').length, color: 'yellow' },
    { value: 'active', label: 'Active', count: state.projects.items.filter((p: Project) => p.status === 'active').length, color: 'green' },
    { value: 'completed', label: 'Completed', count: state.projects.items.filter((p: Project) => p.status === 'completed').length, color: 'blue' },
    { value: 'archived', label: 'Archived', count: state.projects.items.filter((p: Project) => p.status === 'archived').length, color: 'gray' }
  ] as const;

  return (
    <Box>
      <Box mb="6">
        <Heading size="8" mb="2">🏗️ Project Management</Heading>
        <Text size="4" color="gray">Manage your projects using Redux state with input-actions</Text>
      </Box>

      {/* Controls */}
      <Card size="3" mb="6">
        <Flex align="center" gap="4" wrap="wrap">
          <Box>
            <Text as="label" size="2" weight="medium" mb="2" >📋 Filter by Status</Text>
            <Select.Root
              value={state.projects.filter}
              onValueChange={(value) => actions([
                ['action/save', ['projects', 'filter'], value]
              ])()}
            >
              <Select.Trigger style={{ minWidth: '200px' }} />
              <Select.Content>
                {statusOptions.map(option => (
                  <Select.Item key={option.value} value={option.value}>
                    {option.label} ({option.count})
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
          </Box>

          <Box>
            <Text as="label" size="2" weight="medium" mb="2">🔄 Sort by</Text>
            <Select.Root
              value={state.projects.sortBy}
              onValueChange={(value) => actions([
                ['action/save', ['projects', 'sortBy'], value]
              ])()}
            >
              <Select.Trigger style={{ minWidth: '200px' }} />
              <Select.Content>
                <Select.Item value="updatedAt">📅 Last Updated</Select.Item>
                <Select.Item value="createdAt">🆕 Created Date</Select.Item>
                <Select.Item value="name">🔤 Name</Select.Item>
                <Select.Item value="priority">⚡ Priority</Select.Item>
              </Select.Content>
            </Select.Root>
          </Box>

          <Box style={{ marginLeft: 'auto' }}>
            <Button onClick={createSampleProject} size="3">
              <PlusIcon />
              Create Sample Project
            </Button>
          </Box>
        </Flex>
      </Card>

      {/* Project Stats */}
      <Grid columns="4" gap="4" mb="6">
        {statusOptions.slice(1).map(stat => (
          <Card key={stat.value} variant="surface">
            <Flex direction="column" align="center" gap="2">
              <Text size="6" weight="bold" color={stat.color}>{stat.count}</Text>
              <Text size="2" color="gray">{stat.label}</Text>
            </Flex>
          </Card>
        ))}
      </Grid>

      {/* Projects List */}
      {filteredProjects.length === 0 ? (
        <Card size="4" style={{ textAlign: 'center' }}>
          <Heading size="6" mb="2">📭 No Projects Found</Heading>
          <Text size="3" color="gray" mb="4">
            {state.projects.items.length === 0
              ? 'Create your first project to get started!'
              : 'Try adjusting your filters or search query.'
            }
          </Text>
          <Button onClick={createSampleProject} size="3">
            🎯 Create Sample Project
          </Button>
        </Card>
      ) : (
        <Grid columns={{ initial: '1', md: '2', lg: '3' }} gap="4" mb="6">
          {filteredProjects.map((project: Project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onStatusChange={updateProjectStatus}
              onDelete={deleteProject}
              onProgressChange={updateProgress}
            />
          ))}
        </Grid>
      )}

      {/* Bulk Actions */}
      {state.projects.items.length > 0 && (
        <Card size="3">
          <Heading size="4" mb="4">🔧 Bulk Actions</Heading>
          <Flex gap="3" wrap="wrap">
            <Button
              onClick={actions([
                ['action/save', ['projects', 'items'],
                  state.projects.items.map((project: Project) => ({
                    ...project,
                    status: 'active' as const,
                    updatedAt: new Date().toISOString()
                  }))
                ]
              ])}
              variant="soft"
              color="green"
            >
              🚀 Activate All
            </Button>

            <Button
              onClick={actions([
                ['action/save', ['projects', 'items'],
                  state.projects.items.map((project: Project) => ({
                    ...project,
                    status: 'completed' as const,
                    progress: 100,
                    updatedAt: new Date().toISOString()
                  }))
                ]
              ])}
              variant="soft"
              color="blue"
            >
              ✅ Complete All
            </Button>

            <Button
              onClick={actions([
                ['action/batch', [
                  ['action/save', ['projects', 'items'], []],
                  ['action/push', ['ui', 'notifications'], {
                    id: Date.now().toString(),
                    type: 'warning',
                    message: 'All projects cleared',
                    timestamp: new Date().toISOString(),
                    read: false
                  }]
                ]]
              ])}
              variant="soft"
              color="red"
            >
              🗑️ Clear All
            </Button>
          </Flex>
        </Card>
      )}
    </Box>
  );
}

// Individual Project Card Component
interface ProjectCardProps {
  project: Project;
  onStatusChange: (id: string, status: Project['status']) => void;
  onDelete: (id: string) => void;
  onProgressChange: (id: string, progress: number) => void;
}

function ProjectCard({ project, onStatusChange, onDelete, onProgressChange }: ProjectCardProps) {
  const statusColors = {
    planning: 'yellow',
    active: 'green',
    completed: 'blue',
    archived: 'gray'
  } as const;

  const priorityColors = {
    low: 'green',
    medium: 'yellow',
    high: 'orange',
    urgent: 'red'
  } as const;

  return (
    <Card size="2" style={{ borderLeft: `4px solid var(--${statusColors[project.status]}-9)` }}>
      <Flex direction="column" gap="3">
        {/* Header */}
        <Flex align="start" justify="between">
          <Box style={{ flex: 1 }}>
            <Heading size="4" mb="1">{project.name}</Heading>
            <Flex gap="2" mb="2">
              <Badge color={statusColors[project.status]} variant="soft">
                {project.status}
              </Badge>
              <Badge color={priorityColors[project.priority]} variant="outline">
                {project.priority}
              </Badge>
            </Flex>
          </Box>

          <Button
            variant="ghost"
            color="red"
            size="1"
            onClick={() => onDelete(project.id)}
          >
            <TrashIcon />
          </Button>
        </Flex>

        {/* Content */}
        <Text size="2" color="gray" style={{ lineHeight: 1.5 }}>
          {project.description}
        </Text>

        <Flex gap="1" wrap="wrap">
          {project.tags.map((tag: string) => (
            <Badge key={tag} variant="surface" size="1">
              #{tag}
            </Badge>
          ))}
        </Flex>

        {/* Progress */}
        <Box>
          <Flex align="center" justify="between" mb="2">
            <Text size="2" weight="medium">Progress: {project.progress}%</Text>
            <Box style={{ width: '60px' }}>
              <Slider
                value={[project.progress]}
                onValueChange={(value) => onProgressChange(project.id, value[0])}
                max={100}
                step={5}
                size="1"
              />
            </Box>
          </Flex>
          <Progress value={project.progress} size="2" />
        </Box>

        {/* Actions */}
        <Flex align="center" justify="between">
          <Select.Root
            value={project.status}
            onValueChange={(value) => onStatusChange(project.id, value as Project['status'])}
          >
            <Select.Trigger style={{ minWidth: '120px' }} />
            <Select.Content>
              <Select.Item value="planning">📝 Planning</Select.Item>
              <Select.Item value="active">🚀 Active</Select.Item>
              <Select.Item value="completed">✅ Completed</Select.Item>
              <Select.Item value="archived">📦 Archived</Select.Item>
            </Select.Content>
          </Select.Root>

          <Box style={{ textAlign: 'right' }}>
            <Text size="1" color="gray" >
              Created: {new Date(project.createdAt).toLocaleDateString()}
            </Text>
            <Text size="1" color="gray" >
              Updated: {new Date(project.updatedAt).toLocaleDateString()}
            </Text>
          </Box>
        </Flex>
      </Flex>
    </Card>
  );
}

export default ProjectManagement;
