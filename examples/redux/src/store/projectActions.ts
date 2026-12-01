import type { Action } from '@input-actions/core';
import type { Project } from './types';

/** Actions that add a sample project and announce it. Shared by the Projects
 *  tab and the dashboard's "Create Project" quick action. */
export function createSampleProjectActions(): Action[] {
  const now = new Date().toISOString();
  const project: Project = {
    id: Date.now().toString(),
    name: 'Sample Project',
    description: 'A sample project created with Redux actions',
    status: 'planning',
    priority: 'medium',
    createdAt: now,
    updatedAt: now,
    tags: ['sample', 'redux'],
    progress: 0,
  };
  return [
    ['action/batch', [
      ['action/push', ['projects', 'items'], project],
      ['action/increment', ['user', 'stats', 'projectsCreated'], 1],
      ['action/push', ['ui', 'notifications'], {
        id: `${project.id}_notif`,
        type: 'success',
        message: `Project "${project.name}" created successfully!`,
        timestamp: now,
        read: false,
      }],
    ]],
  ];
}
