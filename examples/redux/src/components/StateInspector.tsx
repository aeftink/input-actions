import { useGlobalState } from 'input-actions';
import { useState } from 'react';
import type { AppStore } from '../store';

function StateInspector() {
  const { state } = useGlobalState<AppStore>();
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['user']));
  const [searchQuery, setSearchQuery] = useState('');

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  const expandAll = () => {
    setExpandedSections(new Set(['user', 'projects', 'tasks', 'ui']));
  };

  const collapseAll = () => {
    setExpandedSections(new Set());
  };

  const copyStateToClipboard = () => {
    navigator.clipboard.writeText(JSON.stringify(state, null, 2));
    alert('State copied to clipboard!');
  };

  const filterStateBySearch = (obj: any, path: string = ''): any => {
    if (!searchQuery) return obj;

    const query = searchQuery.toLowerCase();

    if (typeof obj === 'object' && obj !== null) {
      const filtered: any = {};
      let hasMatches = false;

      for (const [key, value] of Object.entries(obj)) {
        const currentPath = path ? `${path}.${key}` : key;

        // Check if current key matches
        if (key.toLowerCase().includes(query) || currentPath.toLowerCase().includes(query)) {
          filtered[key] = value;
          hasMatches = true;
        } else {
          // Recursively filter nested objects
          const filteredValue = filterStateBySearch(value, currentPath);
          if (filteredValue !== null) {
            filtered[key] = filteredValue;
            hasMatches = true;
          }
        }
      }

      return hasMatches ? filtered : null;
    } else {
      // For primitive values, check if the string representation matches
      const stringValue = String(obj).toLowerCase();
      return stringValue.includes(query) ? obj : null;
    }
  };

  const displayState = searchQuery ? filterStateBySearch(state) || {} : state;

  const getStateStats = () => {
    return {
      projects: state.projects.items.length,
      tasks: state.tasks.items.length,
      notifications: state.ui.notifications.length,
      userPreferences: Object.keys(state.user.profile.preferences).length,
      totalStateSize: JSON.stringify(state).length
    };
  };

  const stats = getStateStats();

  return (
    <div className="state-inspector">
      <div className="inspector-header">
        <h3>🔍 Redux State Inspector</h3>
        <p>Real-time view of your Redux store state</p>
      </div>

      {/* Controls */}
      <div className="inspector-controls">
        <div className="search-controls">
          <input
            type="search"
            placeholder="Search state keys/values..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="state-search"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="clear-search"
            >
              ✕
            </button>
          )}
        </div>

        <div className="expand-controls">
          <button onClick={expandAll} className="expand-btn">
            📂 Expand All
          </button>
          <button onClick={collapseAll} className="expand-btn">
            📁 Collapse All
          </button>
          <button onClick={copyStateToClipboard} className="copy-btn">
            📋 Copy State
          </button>
        </div>
      </div>

      {/* State Stats */}
      <div className="state-stats">
        <div className="stats-grid">
          <div className="stat-item">
            <span className="stat-value">{stats.projects}</span>
            <span className="stat-label">Projects</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.tasks}</span>
            <span className="stat-label">Tasks</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.notifications}</span>
            <span className="stat-label">Notifications</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{(stats.totalStateSize / 1024).toFixed(2)}KB</span>
            <span className="stat-label">State Size</span>
          </div>
        </div>
      </div>

      {/* State Tree */}
      <div className="state-tree">
        {Object.entries(displayState).map(([key, value]) => (
          <StateNode
            key={key}
            name={key}
            value={value}
            expanded={expandedSections.has(key)}
            onToggle={() => toggleSection(key)}
            level={0}
          />
        ))}
      </div>

      {searchQuery && Object.keys(displayState).length === 0 && (
        <div className="no-results">
          <p>🔍 No matches found for "{searchQuery}"</p>
          <button onClick={() => setSearchQuery('')}>Clear search</button>
        </div>
      )}
    </div>
  );
}

// State Node Component for recursive rendering
interface StateNodeProps {
  name: string;
  value: any;
  expanded: boolean;
  onToggle: () => void;
  level: number;
}

function StateNode({ name, value, expanded, onToggle, level }: StateNodeProps) {
  const isObject = typeof value === 'object' && value !== null;
  const isArray = Array.isArray(value);
  const isEmpty = isObject && Object.keys(value).length === 0;

  const getValuePreview = () => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'boolean') return value.toString();
    if (typeof value === 'number') return value.toString();
    if (isArray) return `Array(${value.length})`;
    if (isObject) return `Object(${Object.keys(value).length})`;
    return String(value);
  };

  const getTypeIcon = () => {
    if (isArray) return '📋';
    if (isObject) return '📦';
    if (typeof value === 'string') return '🔤';
    if (typeof value === 'number') return '🔢';
    if (typeof value === 'boolean') return '☑️';
    return '❓';
  };

  const getValueClass = () => {
    if (typeof value === 'string') return 'string-value';
    if (typeof value === 'number') return 'number-value';
    if (typeof value === 'boolean') return 'boolean-value';
    if (value === null || value === undefined) return 'null-value';
    return 'object-value';
  };

  return (
    <div className="state-node" style={{ marginLeft: `${level * 20}px` }}>
      <div className="node-header" onClick={isObject ? onToggle : undefined}>
        <span className="node-icon">
          {isObject ? (
            <span className={`expand-icon ${expanded ? 'expanded' : ''}`}>
              {expanded ? '▼' : '▶'}
            </span>
          ) : (
            getTypeIcon()
          )}
        </span>

        <span className="node-name">{name}:</span>

        <span className={`node-value ${getValueClass()}`}>
          {isObject && expanded ? (
            isEmpty ? '{}' : ''
          ) : (
            getValuePreview()
          )}
        </span>

        {isObject && !isEmpty && (
          <span className="node-count">
            {isArray ? `[${value.length}]` : `{${Object.keys(value).length}}`}
          </span>
        )}
      </div>

      {isObject && expanded && !isEmpty && (
        <div className="node-children">
          {Object.entries(value).map(([childKey, childValue], index) => (
            <StateNode
              key={`${childKey}-${index}`}
              name={childKey}
              value={childValue}
              expanded={false} // Child nodes start collapsed
              onToggle={() => {}} // Child nodes don't toggle for simplicity
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default StateInspector;
