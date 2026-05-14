import { ChevronDownIcon, ChevronRightIcon, CopyIcon, Cross2Icon, MagnifyingGlassIcon } from '@radix-ui/react-icons';
import { Badge, Box, Button, Card, Code, Flex, Heading, ScrollArea, Text, TextField } from '@radix-ui/themes';
import { useStore } from '@input-actions/core';
import { useState } from 'react';
import type { AppStore } from '../store';

function StateInspector() {
  // Intentionally subscribes to the full state — this component's job is to
  // display every change. Every other component in the example narrows via
  // a selector.
  const state = useStore<AppStore>();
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
    <Card size="3" mt="6">
      <Box mb="4">
        <Heading size="5" mb="2">🔍 Redux State Inspector</Heading>
        <Text size="3" color="gray">Real-time view of your Redux store state</Text>
      </Box>

      {/* Controls */}
      <Flex align="center" justify="between" gap="4" mb="4" wrap="wrap">
        <Box style={{ flex: 1, maxWidth: '300px' }}>
          <TextField.Root
            placeholder="Search state keys/values..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          >
            <TextField.Slot>
              <MagnifyingGlassIcon height="16" width="16" />
            </TextField.Slot>
            {searchQuery && (
              <TextField.Slot>
                <Button
                  variant="ghost"
                  size="1"
                  onClick={() => setSearchQuery('')}
                >
                  <Cross2Icon height="12" width="12" />
                </Button>
              </TextField.Slot>
            )}
          </TextField.Root>
        </Box>

        <Flex gap="2">
          <Button variant="soft" size="2" onClick={expandAll}>
            📂 Expand All
          </Button>
          <Button variant="soft" size="2" onClick={collapseAll}>
            📁 Collapse All
          </Button>
          <Button variant="soft" size="2" onClick={copyStateToClipboard}>
            <CopyIcon />
            Copy State
          </Button>
        </Flex>
      </Flex>

      {/* State Stats */}
      <Flex gap="4" mb="4" wrap="wrap">
        <Badge variant="soft" color="blue">
          📊 {stats.projects} Projects
        </Badge>
        <Badge variant="soft" color="green">
          ✅ {stats.tasks} Tasks
        </Badge>
        <Badge variant="soft" color="yellow">
          🔔 {stats.notifications} Notifications
        </Badge>
        <Badge variant="soft" color="gray">
          📦 {(stats.totalStateSize / 1024).toFixed(2)}KB State Size
        </Badge>
      </Flex>

      {/* State Tree */}
      <ScrollArea style={{ height: '400px' }}>
        <Box p="3" style={{ background: 'var(--gray-2)', borderRadius: 'var(--radius-2)' }}>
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
        </Box>
      </ScrollArea>

      {searchQuery && Object.keys(displayState).length === 0 && (
        <Box style={{ textAlign: 'center' }} p="4">
          <Text size="3" color="gray">🔍 No matches found for "{searchQuery}"</Text>
          <Button variant="soft" onClick={() => setSearchQuery('')} mt="2">
            Clear search
          </Button>
        </Box>
      )}
    </Card>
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

  const getValueColor = () => {
    if (typeof value === 'string') return 'red';
    if (typeof value === 'number') return 'green';
    if (typeof value === 'boolean') return 'purple';
    if (value === null || value === undefined) return 'gray';
    return 'blue';
  };

  return (
    <Box style={{ marginLeft: `${level * 16}px` }} mb="1">
      <Flex
        align="center"
        gap="2"
        onClick={isObject ? onToggle : undefined}
        style={{ cursor: isObject ? 'pointer' : 'default' }}
        p="1"
        className="state-node-header"
      >
        <Box style={{ width: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {isObject ? (
            expanded ? <ChevronDownIcon /> : <ChevronRightIcon />
          ) : (
            <Text>{getTypeIcon()}</Text>
          )}
        </Box>

        <Code variant="ghost" size="1" weight="medium">
          {name}:
        </Code>

        <Code variant="soft" size="1" color={getValueColor()}>
          {isObject && expanded ? (
            isEmpty ? '{}' : ''
          ) : (
            getValuePreview()
          )}
        </Code>

        {isObject && !isEmpty && (
          <Badge variant="surface" size="1">
            {isArray ? `[${value.length}]` : `{${Object.keys(value).length}}`}
          </Badge>
        )}
      </Flex>

      {isObject && expanded && !isEmpty && (
        <Box style={{ marginLeft: '8px', borderLeft: '1px solid var(--gray-6)', paddingLeft: '8px' }}>
          {Object.entries(value).map(([childKey, childValue], index) => (
            <StateNode
              key={`${childKey}-${index}`}
              name={childKey}
              value={childValue}
              expanded={false} // Child nodes start collapsed for simplicity in this demo
              onToggle={() => {}} // Child nodes don't toggle for simplicity in this demo
              level={level + 1}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}

export default StateInspector;
