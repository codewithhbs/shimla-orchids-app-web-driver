import { Redirect } from 'expo-router';

// Stale/unknown notification link → home
export default function NotFound() { return <Redirect href="/" />; }
