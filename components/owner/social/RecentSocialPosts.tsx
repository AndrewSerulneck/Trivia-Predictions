import { SOCIAL_POST_COPY as COPY } from "@/lib/promo/promoCopy";
import type { SocialPostView } from "@/lib/social/socialTypes";

// The last few posts made through us, by hand or automatically, with a link to each.
export const RecentSocialPosts = ({ posts }: { posts: readonly SocialPostView[] }) =>
  posts.length === 0 ? null : (
    <div className="space-y-1">
      <p className="text-xs font-black uppercase tracking-[0.12em] text-ht-muted">{COPY.recentHeading}</p>
      <ul className="space-y-1">
        {posts.map((post) => (
          <li key={post.id} className="flex items-center justify-between gap-2 text-sm font-semibold text-ht-primary">
            <span className="min-w-0 truncate">
              {COPY.providers[post.provider]} · {COPY.formats[post.format]} ·{" "}
              {new Date(post.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
            {post.status === "published" && post.permalink ? (
              <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-black underline">
                {COPY.view(COPY.providers[post.provider])}
              </a>
            ) : (
              <span className="shrink-0 text-xs font-bold text-ht-muted">
                {post.status === "failed" && post.error === "unconfirmed" ? COPY.notConfirmed : COPY.status[post.status]}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
