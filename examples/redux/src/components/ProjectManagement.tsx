import { useGlobalState } from 'input-actions';
import type { AppStore, Project } from '../store';

function ProjectManagement() {
  const { state, actions } = useGlobalState<AppStore>();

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
        state.projects.items.map(project =>
          project.id === projectId
            ? { ...project, status: newStatus, updatedAt: new Date().toISOString() }
            : project
        )
      ]
    ])();
  };

  const deleteProject = (projectId: string) => {
    const project = state.projects.items.find(p => p.id === projectId);
    actions([
      ['action/batch', [
        ['action/save', ['projects', 'items'],
          state.projects.items.filter(p => p.id !== projectId)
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
        state.projects.items.map(project =>
          project.id === projectId
            ? { ...project, progress, updatedAt: new Date().toISOString() }
            : project
        )
      ]
    ])();
  };

  // Filter and sort projects
  const filteredProjects = state.projects.items
    .filter(project => {
      if (state.projects.filter !== 'all' && project.status !== state.projects.filter) {
        return false;
      }
      if (state.projects.searchQuery) {
        const query = state.projects.searchQuery.toLowerCase();
        return (
          project.name.toLowerCase().includes(query) ||
          project.description.toLowerCase().includes(query) ||
          project.tags.some(tag => tag.toLowerCase().includes(query))
        );
      }
      return true;
    })
    .sort((a, b) => {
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
    { value: 'all', label: '📋 All Projects', count: state.projects.items.length },
    { value: 'planning', label: '📝 Planning', count: state.projects.items.filter(p => p.status === 'planning').length },
    { value: 'active', label: '🚀 Active', count: state.projects.items.filter(p => p.status === 'active').length },
    { value: 'completed', label: '✅ Completed', count: state.projects.items.filter(p => p.status === 'completed').length },
    { value: 'archived', label: '📦 Archived', count: state.projects.items.filter(p => p.status === 'archived').length }
  ];

  return (
    <div className="project-management">
      <div className="projects-header">
        <h2>🏗️ Project Management</h2>
        <p>Manage your projects using Redux state with input-actions</p>
      </div>

      {/* Controls */}
      <div className="projects-controls">
        <div className="control-group">
          <label htmlFor="filter">📋 Filter by Status:</label>
          <select
            id="filter"
            value={state.projects.filter}
            onChange={actions([
              ['action/save', ['projects', 'filter'], 'event/target.value']
            ])}
          >
            {statusOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label htmlFor="sortBy">🔄 Sort by:</label>
          <select
            id="sortBy"
            value={state.projects.sortBy}
            onChange={actions([
              ['action/save', ['projects', 'sortBy'], 'event/target.value']
            ])}
          >
            <option value="updatedAt">📅 Last Updated</option>
            <option value="createdAt">🆕 Created Date</option>
            <option value="name">🔤 Name</option>
            <option value="priority">⚡ Priority</option>
          </select>
        </div>

        <button
          onClick={createSampleProject}
          className="create-project-btn"
        >
          ➕ Create Sample Project
        </button>
      </div>

      {/* Project Stats */}
      <div className="project-stats">
        {statusOptions.slice(1).map(stat => (
          <div key={stat.value} className={`stat-card ${stat.value}`}>
            <div className="stat-number">{stat.count}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Projects List */}
      <div className="projects-list">
        {filteredProjects.length === 0 ? (
          <div className="empty-state">
            <h3>📭 No Projects Found</h3>
            <p>
              {state.projects.items.length === 0
                ? 'Create your first project to get started!'
                : 'Try adjusting your filters or search query.'
              }
            </p>
            <button onClick={createSampleProject} className="create-first-project">
              🎯 Create Sample Project
            </button>
          </div>
        ) : (
          <div className="projects-grid">
            {filteredProjects.map(project => (
              <ProjectCard
                key={project.id}
                project={project}
                onStatusChange={updateProjectStatus}
                onDelete={deleteProject}
                onProgressChange={updateProgress}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bulk Actions */}
      {state.projects.items.length > 0 && (
        <div className="bulk-actions">
          <h3>🔧 Bulk Actions</h3>
          <div className="bulk-buttons">
            <button
              onClick={actions([
                ['action/save', ['projects', 'items'],
                  state.projects.items.map(project => ({
                    ...project,
                    status: 'active' as const,
                    updatedAt: new Date().toISOString()
                  }))
                ]
              ])}
              className="bulk-btn activate"
            >
              🚀 Activate All
            </button>

            <button
              onClick={actions([
                ['action/save', ['projects', 'items'],
                  state.projects.items.map(project => ({
                    ...project,
                    status: 'completed' as const,
                    progress: 100,
                    updatedAt: new Date().toISOString()
                  }))
                ]
              ])}
              className="bulk-btn complete"
            >
              ✅ Complete All
            </button>

            <button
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
              className="bulk-btn danger"
            >
              🗑️ Clear All
            </button>
          </div>
        </div>
      )}
    </div>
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
  const statusEmojis = {
    planning: '📝',
    active: '🚀',
    completed: '✅',
    archived: '📦'
  };

  const priorityEmojis = {
    low: '🟢',
    medium: '🟡',
    high: '🟠',
    urgent: '🔴'
  };

  return (
    <div className={`project-card ${project.status}`}>
      <div className="project-header">
        <div className="project-title">
          <h4>{project.name}</h4>
          <div className="project-meta">
            <span className="status">
              {statusEmojis[project.status]} {project.status}
            </span>
            <span className="priority">
              {priorityEmojis[project.priority]} {project.priority}
            </span>
          </div>
        </div>

        <button
          onClick={() => onDelete(project.id)}
          className="delete-btn"
          title="Delete project"
        >
          🗑️
        </button>
      </div>

      <div className="project-content">
        <p className="project-description">{project.description}</p>

        <div className="project-tags">
          {project.tags.map(tag => (
            <span key={tag} className="tag">#{tag}</span>
          ))}
        </div>
      </div>

      <div className="project-progress">
        <div className="progress-header">
          <span>Progress: {project.progress}%</span>
          <input
            type="range"
            min="0"
            max="100"
            value={project.progress}
            onChange={(e) => onProgressChange(project.id, parseInt(e.target.value))}
            className="progress-slider"
          />
        </div>
        <div className="progress-bar">
          <div
            className="progress-fill"
            style={{ width: `${project.progress}%` }}
          />
        </div>
      </div>

      <div className="project-actions">
        <select
          value={project.status}
          onChange={(e) => onStatusChange(project.id, e.target.value as Project['status'])}
          className="status-select"
        >
          <option value="planning">📝 Planning</option>
          <option value="active">🚀 Active</option>
          <option value="completed">✅ Completed</option>
          <option value="archived">📦 Archived</option>
        </select>

        <div className="project-dates">
          <small>Created: {new Date(project.createdAt).toLocaleDateString()}</small>
          <small>Updated: {new Date(project.updatedAt).toLocaleDateString()}</small>
        </div>
      </div>
    </div>
  );
}

export default ProjectManagement;
