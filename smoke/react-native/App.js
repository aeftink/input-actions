// React Native callbacks pass values, not DOM events, so actions read them
// with `event/arg` instead of `event/target.value`.
import { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import {
  StoreProvider,
  increment,
  save,
  useDispatch,
  useLocalActions,
  useStore,
} from '@input-actions/core';
import { createZustandStoreSync } from '@input-actions/zustand';
import { useClock } from '@input-actions/timers';

function Counter() {
  const count = useStore((s) => s.count);
  const dispatch = useDispatch();
  return (
    <Pressable onPress={() => dispatch(increment(['count']))}>
      <Text>count: {count}</Text>
    </Pressable>
  );
}

export default function App() {
  const [store] = useState(() => createZustandStoreSync({ count: 0, _async: {} }));
  const { state, actions } = useLocalActions({ name: '', on: false });
  const now = useClock();
  return (
    <StoreProvider store={store}>
      <View>
        <TextInput testID="name" value={state.name} onChangeText={actions(save(['name'], 'event/arg'))} />
        <Switch testID="on" value={state.on} onValueChange={actions(save(['on'], 'event/arg'))} />
        <Text testID="out">{`${state.name} ${state.on} ${now > 0}`}</Text>
        <Counter />
      </View>
    </StoreProvider>
  );
}
