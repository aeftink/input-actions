import FeedClient from './FeedClient';

/**
 * Feed route. The initial data was already loaded by the layout (the
 * personal feed for the authenticated user); this page renders the
 * interactive shell. Tab switches are client-side dispatches that hit
 * Server Actions to load other tabs.
 */
export default function FeedPage() {
  return <FeedClient />;
}
