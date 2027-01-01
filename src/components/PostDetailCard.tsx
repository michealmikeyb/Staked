import { useMemo, useState, useEffect, useCallback } from 'react';
import { useBackend } from '../lib/api/context';
import { instanceFromActorId } from '../lib/urlUtils';
import { useSettings } from '../lib/SettingsContext';
import type { Post as NeutralPost, Comment } from '../lib/api/types';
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
  published?: string;
}

interface Community {
  name: string;
  actor_id: string;
}

interface Creator {
  name: string;
  display_name?: string | null;
  actor_id?: string;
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
  notifCommentApId?: string;
  // Backend-native post id; overrides the one derived from the legacy `post.id`/`ap_id`
  // (which is NaN for Bluesky post ids).
  neutralId?: string;
}

export default function PostDetailCard({
  post, community, creator, counts, notifCommentApId, neutralId,
}: Props) {
  const backend = useBackend();
  const { settings } = useSettings();
  const [activeSort, setActiveSort] = useState<string>(() => settings.defaultCommentSortId);

  const neutralPost = useMemo<NeutralPost>(() => {
    const srcInstance = instanceFromActorId(community.actor_id);
    const authorInstance = creator.actor_id ? instanceFromActorId(creator.actor_id) : '';
    return {
      id: neutralId ?? (post.ap_id ? `${post.id}|${post.ap_id}` : String(post.id)),
      source: {
        id: community.actor_id,
        handle: `${community.name}@${srcInstance}`,
        name: community.name,
        icon: undefined,
        counts: { members: 0, posts: 0 },
      },
      author: {
        id: creator.actor_id ?? creator.name,
        handle: authorInstance ? `${creator.name}@${authorInstance}` : creator.name,
        displayName: creator.display_name ?? undefined,
        avatar: undefined,
        profileUrl: creator.actor_id ?? '',
      },
      title: post.name,
      body: post.body ?? undefined,
      externalUrl: post.url ?? undefined,
      mediaUrl: post.thumbnail_url ?? undefined,
      nsfw: post.nsfw ?? false,
      publishedAt: post.published ?? new Date().toISOString(),
      permalink: post.ap_id,
      counts: { score: counts.score, comments: counts.comments },
      viewer: undefined,
    };
  }, [post, community, creator, counts, neutralId]);

  const [allComments, setAllComments] = useState<Comment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAllComments([]);
    setNextCursor(null);
    setCommentsLoaded(false);
    backend.comments.list(neutralPost.id, {
      sortId: activeSort,
      sourceHandle: neutralPost.source.handle,
      targetCommentApId: notifCommentApId,
      cursor: null,
    }).then((page) => {
      if (!cancelled) {
        setAllComments(page.items);
        setNextCursor(page.nextCursor);
        setCommentsLoaded(true);
      }
    }).catch(() => { if (!cancelled) setCommentsLoaded(true); });
    return () => { cancelled = true; };
  // notifCommentApId intentionally omitted — only used on initial mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neutralPost.id, neutralPost.source.handle, activeSort]);

  const handleLoadMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    backend.comments.list(neutralPost.id, {
      sortId: activeSort,
      sourceHandle: neutralPost.source.handle,
      cursor: nextCursor,
    }).then((page) => {
      setAllComments((prev) => {
        const existing = new Set(prev.map((c) => c.id));
        return [...prev, ...page.items.filter((c) => !existing.has(c.id))];
      });
      setNextCursor(page.nextCursor);
      setLoadingMore(false);
    }).catch(() => { setLoadingMore(false); });
  }, [nextCursor, loadingMore, neutralPost.id, activeSort, backend]);

  // Reply state
  const [replyTarget, setReplyTarget] = useState<Comment | null>(null);
  const [replyMode, setReplyMode] = useState<'reply' | 'new' | null>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const handleReply = (c?: Comment) => {
    if (c) {
      setReplyTarget(c);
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

  const handleReplySubmit = async (content: string) => {
    await backend.comments.create({
      postId: neutralPost.id,
      parentId: replyTarget?.id,
      body: content,
    });
    handleCloseReply();
  };

  // Handle keyboard offset when ReplySheet is open
  useEffect(() => {
    if (!replyMode || !window.visualViewport) return;
    const vv = window.visualViewport;
    const handler = () => setKeyboardOffset(window.innerHeight - vv.height - vv.offsetTop);
    vv.addEventListener('resize', handler);
    handler();
    return () => { vv.removeEventListener('resize', handler); setKeyboardOffset(0); };
  }, [replyMode]);

  const highlightCommentId = useMemo(() => {
    if (!commentsLoaded || !notifCommentApId) return undefined;
    return allComments.find((c) => c.permalink === notifCommentApId)?.id;
  }, [allComments, commentsLoaded, notifCommentApId]);

  return (
    <div style={{
      position: 'relative', width: '92vw', maxWidth: 440,
      height: 'calc(100dvh - 72px)',
      borderRadius: 20, background: 'var(--card-bg, #1e2128)',
      boxShadow: '0 8px 32px rgba(0,0,0,0.5)', margin: '12px 0',
      display: 'flex', flexDirection: 'column',
    }}>
      <PostCardShell
        post={neutralPost}
        comments={allComments}
        commentsLoaded={commentsLoaded}
        highlightCommentId={highlightCommentId}
        activeSort={activeSort}
        onSortChange={setActiveSort}
        onLoadMore={nextCursor ? handleLoadMore : undefined}
        loadingMore={loadingMore}
        onReply={handleReply}
      />

      {/* Reply button at the bottom of the card */}
      {backend.session?.viewer && (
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
      {backend.session?.viewer && (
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
            key={replyMode ? `detail-${replyTarget?.id ?? 'new'}` : 'closed'}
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
