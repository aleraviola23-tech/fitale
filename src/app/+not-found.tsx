import { Redirect } from 'expo-router';

/** Any unknown path (e.g. when the web build is hosted under a sub-folder) goes home. */
export default function NotFound() {
  return <Redirect href="/" />;
}
