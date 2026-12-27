import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowUpRight, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { RouteLoader } from '@/components/layout/route-loader'
import { LoadError } from '@/components/shared/load-error'
import { PageTitle, SectionTitle } from '@/components/shared/page-header'
import { useAuth } from '@/hooks/use-auth'
import {
  followUser,
  getFollowCounts,
  getProfileByUsername,
  isFollowing,
  unfollowUser,
} from '@/features/profile/api'
import { useInfiniteArtworks } from '@/features/artwork/hooks/use-infinite-artworks'
import { useIntersectionObserver } from '@/hooks/use-intersection-observer'
import { ArtWall } from '@/features/artwork/components/art-wall'
import { ArtworkCard } from '@/features/artwork/components/artwork-card'
import type { Profile, SocialLink } from '@/features/profile/types'
import { sanitizeImageUrl } from '@/lib/image-url'

/** Links come from the artist, so only web addresses get through. */
function parseSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is SocialLink =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.label === 'string' &&
      typeof item.url === 'string' &&
      /^https?:\/\//i.test(item.url),
  )
}

export function PublicProfilePage() {
  const { username } = useParams<{ username: string }>()
  const { user } = useAuth()

  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [counts, setCounts] = useState({ followers: 0, following: 0 })
  const [following, setFollowing] = useState(false)
  const [followBusy, setFollowBusy] = useState(false)

  const load = useCallback(async () => {
    if (!username) return
    setLoading(true)
    try {
      const data = await getProfileByUsername(username)
      setProfile(data)
      const [followCounts, viewerFollows] = await Promise.all([
        getFollowCounts(data.id),
        user ? isFollowing(user.id, data.id) : Promise.resolve(false),
      ])
      setCounts(followCounts)
      setFollowing(viewerFollows)
    } catch {
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }, [username, user])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <RouteLoader />
  if (!profile) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <p className="text-muted-foreground">No artist found at @{username}.</p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/homepage">See the community</Link>
        </Button>
      </div>
    )
  }

  const { id: profileId } = profile
  const isOwnProfile = user?.id === profileId
  const socialLinks = parseSocialLinks(profile.social_links)
  const chips = [...new Set([...profile.favorite_mediums, ...profile.skills])]
  const banner = sanitizeImageUrl(profile.banner_url)
  const avatar = sanitizeImageUrl(profile.avatar_url)
  const accent = profile.accent_color ?? 'var(--ink-violet)'

  async function handleFollowToggle() {
    if (!user || isOwnProfile) return
    setFollowBusy(true)
    try {
      if (following) {
        await unfollowUser(user.id, profileId)
        setCounts((c) => ({ ...c, followers: c.followers - 1 }))
      } else {
        await followUser(user.id, profileId)
        setCounts((c) => ({ ...c, followers: c.followers + 1 }))
      }
      setFollowing((f) => !f)
    } catch {
      toast.error('Could not update follow status.')
    } finally {
      setFollowBusy(false)
    }
  }

  const header = (
    <div>
      <div
        className="flex size-24 items-center justify-center overflow-hidden rounded-full border-4 bg-pass-v3 sm:size-28"
        style={{ borderColor: accent }}
      >
        {avatar ? (
          <img src={avatar} alt="" className="size-full object-cover" />
        ) : (
          <span aria-hidden="true" className="font-display text-5xl leading-none uppercase">
            {profile.username[0]}
          </span>
        )}
      </div>
      <PageTitle className="mt-5">{profile.display_name || profile.username}</PageTitle>
      <p className="mt-3 text-lg text-muted-foreground">@{profile.username}</p>

      {profile.bio && <p className="mt-5 max-w-[60ch] text-lg leading-relaxed whitespace-pre-line">{profile.bio}</p>}

      <p className="mt-5 text-muted-foreground">
        <span className="font-code text-foreground">{counts.followers}</span>{' '}
        {counts.followers === 1 ? 'follower' : 'followers'},{' '}
        <span className="font-code text-foreground">{counts.following}</span> following,{' '}
        <span className="font-code text-foreground">{profile.xp}</span> XP
      </p>

      {chips.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <Badge key={chip} variant="secondary" className="h-7 px-3 text-sm">
              {chip}
            </Badge>
          ))}
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        {isOwnProfile ? (
          <Button asChild variant="outline">
            <Link to="/settings">
              <Pencil aria-hidden="true" /> Edit profile
            </Link>
          </Button>
        ) : (
          user && (
            <Button
              variant={following ? 'outline' : 'brand'}
              aria-pressed={following}
              disabled={followBusy}
              onClick={() => void handleFollowToggle()}
            >
              {following ? 'Following' : 'Follow artist'}
            </Button>
          )
        )}
        {socialLinks.map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-medium text-ink-pink-light hover:underline"
          >
            {link.label}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        ))}
      </div>
    </div>
  )

  return (
    <div className="w-full pb-16">
      {banner && <img src={banner} alt="" className="h-40 w-full object-cover sm:h-64" />}
      <Gallery key={profileId} profile={profile} isOwn={isOwnProfile} header={header} />
    </div>
  )
}

/** The newest public piece hangs beside the artist's name; everything else follows on the wall. */
function Gallery({ profile, isOwn, header }: { profile: Profile; isOwn: boolean; header: React.ReactNode }) {
  const { items, hasMore, loading, failed, loadMore, refresh } = useInfiniteArtworks({
    ownerId: profile.id,
    visibility: 'public',
  })
  const sentinelRef = useIntersectionObserver(loadMore, hasMore && !loading && !failed)
  const [lead, ...rest] = items
  const leadSrc = sanitizeImageUrl(lead?.cover_image_url)

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        {header}
        {lead && leadSrc && (
          <Link
            to={`/artwork/${lead.id}`}
            className="group sheet mx-auto block w-fit max-w-full rotate-2 p-3 transition-[rotate] duration-300 ease-out hover:rotate-0 sm:p-4"
          >
            <img
              src={leadSrc}
              alt={lead.title}
              crossOrigin="anonymous"
              className="block h-auto max-h-[32rem] w-auto max-w-full bg-paper-rule"
            />
            <span className="mt-3 block font-display text-3xl leading-none break-words uppercase">{lead.title}</span>
          </Link>
        )}
      </div>

      {failed ? (
        <LoadError what="this gallery" onRetry={() => void refresh()} />
      ) : items.length === 0 && !loading ? (
        <div className="mt-14 rounded-md border-2 border-dashed border-input px-6 py-16 text-center">
          <p className="font-display text-3xl leading-none uppercase">No public work yet</p>
          {isOwn && (
            <>
              <p className="mt-3 text-muted-foreground">Set a piece to public and it hangs here.</p>
              <Button asChild variant="brand" className="mt-5">
                <Link to="/portfolio">Open portfolio</Link>
              </Button>
            </>
          )}
        </div>
      ) : (
        (rest.length > 0 || loading) && (
          <section className="mt-16">
            <SectionTitle>Gallery</SectionTitle>
            <div className="mt-5">
              <ArtWall loading={loading}>
                {rest.map((artwork) => (
                  <ArtworkCard key={artwork.id} artwork={artwork} />
                ))}
              </ArtWall>
            </div>
          </section>
        )
      )}
      <div ref={sentinelRef} className="h-1" />
    </div>
  )
}
