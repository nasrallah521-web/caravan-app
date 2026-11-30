import { Redirect } from 'expo-router';

/** Unknown links (old or mistyped) go to the home screen. */
export default function NotFound() {
  return <Redirect href="/" />;
}
