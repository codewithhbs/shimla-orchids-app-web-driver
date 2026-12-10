// Unknown deep link or stale notification path: go home instead of a dead screen
import { Redirect } from 'expo-router';

export default function NotFound() {
  return <Redirect href="/" />;
}
