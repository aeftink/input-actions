// store/initialState.ts - Initial Application State

import { AppState } from './types';

/**
 * Initial state for the Redux store
 * Centralized definition for type safety and reusability
 */
export const initialState: AppState = {
  // User management
  user: {
    profile: {
      id: '',
      name: '',
      email: '',
      avatar: '',
      role: 'user',
      preferences: {
        theme: 'dark',
        notifications: true,
        language: 'en',
        timezone: 'UTC'
      }
    },
    stats: {
      loginCount: 0,
      lastLogin: null,
      projectsCreated: 0,
      tasksCompleted: 0
    }
  },

  // Project management
  projects: {
    items: [],
    activeProjectId: null,
    filter: 'all',
    sortBy: 'updatedAt',
    searchQuery: ''
  },

  // Task management
  tasks: {
    items: [],
    filter: 'all',
    groupBy: 'status'
  },

  // Application UI state
  ui: {
    activeTab: 'dashboard',
    sidebarOpen: true,
    loading: false,
    notifications: [],
    modal: {
      isOpen: false,
      type: null,
      data: null
    }
  }
};
