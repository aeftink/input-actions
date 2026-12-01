
interface StoreSelectorProps {
  currentStore: 'simple' | 'redux' | 'zustand';
  onStoreChange: (store: 'simple' | 'redux' | 'zustand') => void;
}

function StoreSelector({ currentStore, onStoreChange }: StoreSelectorProps) {
  const storeOptions = [
    {
      value: 'simple' as const,
      label: 'Simple Store',
      description: 'Zero dependencies, pure JavaScript',
      features: ['Lightweight', 'No external deps', 'Fast']
    },
    {
      value: 'redux' as const,
      label: 'Redux Store',
      description: 'Redux Toolkit integration',
      features: ['DevTools', 'Middleware', 'Ecosystem']
    },
    {
      value: 'zustand' as const,
      label: 'Zustand Store',
      description: 'Modern state management',
      features: ['Small bundle', 'TypeScript', 'Flexible']
    }
  ];

  return (
    <div className="store-selector">
      <h3>Store Backend</h3>
      <p>Switch between different state management backends - same actions, different implementations!</p>

      <div className="store-options">
        {storeOptions.map(option => (
          <div
            key={option.value}
            className={`store-option ${currentStore === option.value ? 'active' : ''}`}
            onClick={() => onStoreChange(option.value)}
          >
            <div className="store-header">
              <input
                type="radio"
                name="store"
                value={option.value}
                checked={currentStore === option.value}
                onChange={() => onStoreChange(option.value)}
                // The card's onClick would otherwise switch the store a
                // second time for the same click.
                onClick={(e) => e.stopPropagation()}
                className="store-radio"
              />
              <label className="store-label">
                <strong>{option.label}</strong>
                <span className="store-description">{option.description}</span>
              </label>
            </div>

            <div className="store-features">
              {option.features.map(feature => (
                <span key={feature} className="feature-tag">
                  {feature}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="current-store-info">
        <p>
          <strong>Current:</strong> {storeOptions.find(opt => opt.value === currentStore)?.label}
        </p>
        <small>
          State is preserved when switching stores. Try changing a value and then switching backends!
        </small>
      </div>
    </div>
  );
}

export default StoreSelector;
