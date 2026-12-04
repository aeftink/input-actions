import { useStore } from '@input-actions/core';
import React, { useState } from 'react';

function StateInspector() {
  // Intentionally subscribes to the full state — this component's job is to
  // display every change. Other components in this app narrow to their slice.
  const state = useStore();
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string[]>([]);

  const getValueAtPath = (obj: any, path: string[]): any => {
    return path.reduce((current, key) => current?.[key], obj);
  };

  const renderValue = (value: any, path: string[] = []): React.ReactNode => {
    if (value === null) return <span className="value-null">null</span>;
    if (value === undefined) return <span className="value-undefined">undefined</span>;
    if (typeof value === 'boolean') return <span className="value-boolean">{String(value)}</span>;
    if (typeof value === 'number') return <span className="value-number">{value}</span>;
    if (typeof value === 'string') return <span className="value-string">"{value}"</span>;

    if (Array.isArray(value)) {
      return (
        <div className="value-array">
          <span className="array-bracket">[</span>
          {value.length === 0 ? (
            <span className="empty-array">empty</span>
          ) : (
            <div className="array-items">
              {value.map((item, index) => (
                <div key={index} className="array-item">
                  <span className="array-index">{index}:</span>
                  {renderValue(item, [...path, String(index)])}
                </div>
              ))}
            </div>
          )}
          <span className="array-bracket">]</span>
        </div>
      );
    }

    if (typeof value === 'object') {
      const keys = Object.keys(value);
      return (
        <div className="value-object">
          <span className="object-bracket">{'{'}</span>
          {keys.length === 0 ? (
            <span className="empty-object">empty</span>
          ) : (
            <div className="object-items">
              {keys.map(key => (
                <div key={key} className="object-item">
                  <span
                    className="object-key"
                    onClick={() => setSelectedPath([...path, key])}
                  >
                    {key}:
                  </span>
                  {renderValue(value[key], [...path, key])}
                </div>
              ))}
            </div>
          )}
          <span className="object-bracket">{'}'}</span>
        </div>
      );
    }

    return <span className="value-unknown">{String(value)}</span>;
  };

  return (
    <div className="state-inspector">
      <div className="inspector-header">
        <h3>State Inspector</h3>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="toggle-btn"
        >
          {isExpanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {isExpanded && (
        <div className="inspector-content">
          <div className="state-tree">
            {renderValue(state)}
          </div>

          {selectedPath.length > 0 && (
            <div className="selected-path">
              <h4>Selected Path</h4>
              <code className="path-code">
                state.{selectedPath.join('.')}
              </code>
              <div className="path-value">
                <strong>Value:</strong>
                <pre>{JSON.stringify(getValueAtPath(state, selectedPath), null, 2)}</pre>
              </div>
              <button
                onClick={() => setSelectedPath([])}
                className="clear-selection"
              >
                Clear Selection
              </button>
            </div>
          )}
        </div>
      )}

      <div className="inspector-stats">
        <div className="stat">
          <span className="stat-label">User Fields:</span>
          <span className="stat-value">
            {Object.keys(state.user || {}).length}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Cart Items:</span>
          <span className="stat-value">
            {state.cart?.items?.length || 0}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Todos:</span>
          <span className="stat-value">
            {state.todos?.items?.length || 0}
          </span>
        </div>
      </div>
    </div>
  );
}

export default StateInspector;
