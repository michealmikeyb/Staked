import { useMemo, useState, useEffect } from 'react';
import { instanceFromActorId } from '../lib/urlUtils';
import { useCommentLoader } from '../hooks/useCommentLoader';
import { type AuthState } from '../lib/store';
import { type CommentView, type CommentSortType } from '../lib/lemmy';
import { useSettings } from '../lib/SettingsContext';
import PostCardShell from './PostCardShell';
import ReplySheet from './ReplySheet';

interface Post {
  id: number;
  name: string;
  ap_id: string;
  url?: string | null;
  body?: string | null;
  thumbnail_url?: string | null;
  nsfw?: boolean;
  published: string;
}

interface Community {
  name: string;
  actor_id: string;
}

interface Creator {
  name: string;
  display_name?: string | null;
}

interface Counts {
  score: number;
  comments: number;
}

interface Props {
  post: Post;
  community: Community;
  creator: Creator;
  counts: Counts;
  auth?: AuthState;
  notifCommentApId?: string;
}

export default function PostDetailCard({
  post, community, creator, counts, auth, notifCommentApId,
}: Props) {
  const anonAuth: AuthState = useMemo(() => ({
    instance: instanceFromActorId(community.actor_id),
    token: '',
    username: '',
  }), [community.actor_id]);

  const { settings } = useSettings();
  const [activeSort, setActiveSort] = useState<CommentSortType>(() => settings.commentSort);

  // Reply state
  const [replyTarget, setReplyTarget] = useState<CommentView | null>(null);
  const [replyMode, setReplyMode] = useState<'reply' | 'new' | null>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  // Handle keyboard offset when ReplySheet is open
  useEffect(() => {
    if (!replyMode || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handler = () => setKeyboardOffset(window.innerHeight - vv.height - vv.offsetTop);
    vv.addEventListener('resize', handler);
    handler();
    return () => { vv.removeEventListener('resize', handler); setKeyboardOffset(0); };
  }, [replyMode]);

  const handleReply = (cv?: CommentView) => {
    if (cv) {
      setReplyTarget(cv);
      setReplyMode('reply');
    } else {
      setReplyTarget(null);
      setReplyMode('new');
    }
  };

  const handleCloseReply = () => {
    setReplyTarget(null);
    setReplyMode(null);
  };

  const { comments, commentsLoaded } = useCommentLoader(
    { ap_id: post.ap_id, id: post.id },
    { actor_id: community.actor_id },
    auth ?? anonAuth,
    activeSort,
  );

  const highlightCommentId = useMemo(() => {
    if (!commentsLoaded || !notifCommentApId) return undefined;
    return comments.find((c) => c.comment.ap_id === notifCommentApId)?.comment.id;
  }, [comments, commentsLoaded, notifCommentApId]);

  const handleReplySubmit = async (content: string) => {
    if (!auth) return;
    // Import createComment dynamically to avoid circular deps
    const { createComment } = await import('../lib/lemmy');
    const parentId = replyTarget
      ? (await import('../lib/lemmy').then(m =>
          m.resolveCommentId(auth.instance, auth.token, replyTarget.comment.ap_id).catch(() => null)
        ) ?? replyTarget.comment.id ?? undefined)
      : undefined;
    await createComment(auth.instance, auth.token, post.id, content, parentId);
    handleCloseReply();
  };

  return (
    <div style={{
      position: 'relative', width: '92vw', maxWidth: 440,
      height: 'calc(100dvh - 72px)',
      borderRadius: 20, background: 'var(--card-bg, #1e2128)',
      boxShadow: '0 8px 32px rgba(0,0,0,0.5)', margin: '12px 0',
      display: 'flex', flexDirection: 'column',
    }}>
      <PostCardShell
        post={post}
        community={community}
        creator={creator}
        counts={counts}
        auth={auth}
        comments={comments}
        commentsLoaded={commentsLoaded}
        highlightCommentId={highlightCommentId}
        activeSort={activeSort}
        onSortChange={setActiveSort}
        onReply={handleReply}
      />

      {/* Reply button at the bottom of the card */}
      {auth && (
        <div style={{ padding: '8px 12px 12px', display: 'flex', justifyContent: 'center' }}>
          <button
            data-testid="reply-button"
            onClick={() => handleReply()}
            style={{
              background: 'var(--accent, #ff6b35)',
              color: '#fff',
              border: 'none',
              borderRadius: 20,
              padding: '8px 28px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(255, 107, 53, 0.3)',
            }}
          >
            ↩ Reply
          </button>
        </div>
      )}

      {/* ReplySheet positioned above keyboard */}
      {auth && (
        <div
          data-testid="reply-wrapper"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: keyboardOffset,
            zIndex: 10,
          }}
        >
          <ReplySheet
            mode={replyMode}
            target={replyMode !== 'new' ? replyTarget ?? undefined : undefined}
            onSubmit={handleReplySubmit}
            onClose={handleCloseReply}
          />
        </div>
      )}
    </div>
  );
}
