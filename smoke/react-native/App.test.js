import { fireEvent, render, screen } from '@testing-library/react-native';
import App from './App';

test('local and global state update from native callbacks', async () => {
  await render(<App />);
  await fireEvent.changeText(screen.getByTestId('name'), 'walter');
  await fireEvent(screen.getByTestId('on'), 'valueChange', true);
  expect(screen.getByTestId('out').props.children).toBe('walter true true');

  await fireEvent.press(screen.getByText(/count:/));
  await fireEvent.press(screen.getByText(/count:/));
  expect(screen.getByText('count: 2')).toBeTruthy();
});
