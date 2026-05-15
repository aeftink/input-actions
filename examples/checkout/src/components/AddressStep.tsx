import { useBoundActions, useStore } from '@input-actions/core';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

export default function AddressStep() {
  const address = useStore<AppState, AppState['address']>((s) => s.address);

  // One bound id per field. The flat-entry shape; no params.
  const nameH = useBoundActions('address.name');
  const line1H = useBoundActions('address.line1');
  const cityH = useBoundActions('address.city');
  const zipH = useBoundActions('address.postalCode');
  const countryH = useBoundActions('address.country');

  return (
    <div className="step">
      <h2>Shipping address</h2>
      <div className="form-grid">
        <Field
          label="Full name"
          value={address.name}
          onChange={nameH.onChange}
          autoFocus
        />
        <Field
          label="Street address"
          value={address.line1}
          onChange={line1H.onChange}
        />
        <Field label="City" value={address.city} onChange={cityH.onChange} />
        <Field
          label="Postal code"
          value={address.postalCode}
          onChange={zipH.onChange}
        />
        <Field
          label="Country"
          value={address.country}
          onChange={countryH.onChange}
        />
      </div>
      <WizardNav />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange?: (e?: React.SyntheticEvent) => void;
  autoFocus?: boolean;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type="text"
        value={value}
        onChange={onChange}
        autoFocus={autoFocus}
      />
    </label>
  );
}
