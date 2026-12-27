import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { TagInput } from '@/components/shared/tag-input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/use-auth'
import { signOut } from '@/lib/auth'
import { useOwnProfile } from '@/features/profile/hooks/use-own-profile'
import { updateProfile, uploadAvatar, uploadBanner } from '@/features/profile/api'
import { AvatarUpload } from '@/features/profile/components/avatar-upload'
import { BannerUpload } from '@/features/profile/components/banner-upload'
import { SocialLinksEditor } from '@/features/profile/components/social-links-editor'
import { AccentColorPicker } from '@/features/profile/components/accent-color-picker'
import type { SocialLink } from '@/features/profile/types'

function parseSocialLinks(value: unknown): SocialLink[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is SocialLink =>
      typeof item === 'object' && item !== null && 'label' in item && 'url' in item,
  )
}

/** One topic per band: what it is on the left, its fields on the right. */
function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-t-2 border-border py-9 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div>
        <h2 className="font-display text-3xl leading-none uppercase">{title}</h2>
        {hint && <p className="mt-2 text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  )
}

export function SettingsPage() {
  const { user } = useAuth()
  const { profile, loading, setProfile } = useOwnProfile()

  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [mediums, setMediums] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [socialLinks, setSocialLinks] = useState<SocialLink[]>([])
  const [accentColor, setAccentColor] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!profile) return
    setUsername(profile.username)
    setDisplayName(profile.display_name ?? '')
    setBio(profile.bio ?? '')
    setMediums(profile.favorite_mediums)
    setSkills(profile.skills)
    setSocialLinks(parseSocialLinks(profile.social_links))
    setAccentColor(profile.accent_color)
  }, [profile])

  if (loading || !profile || !user) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <Skeleton className="h-16 w-64" />
        <div className="mt-8">
          <Skeleton className="h-40 w-full rounded-md" />
          <Skeleton className="-mt-10 ml-2 size-20 rounded-full border-4 border-background" />
          <div className="mt-8 grid grid-cols-2 gap-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
          <Skeleton className="mt-4 h-20 w-full" />
        </div>
      </div>
    )
  }

  async function handleSave() {
    if (!user) return
    setSaving(true)
    try {
      const updated = await updateProfile(user.id, {
        username,
        display_name: displayName || null,
        bio: bio || null,
        favorite_mediums: mediums,
        skills,
        social_links: socialLinks
          .filter((l) => l.label.trim() && l.url.trim())
          .map(({ label, url }) => ({
            label: label.trim(),
            url: /^[a-z][a-z0-9+.-]*:/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`,
          })),
        accent_color: accentColor,
      })
      setProfile(updated)
      toast.success('Profile updated.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <PageHeader
        title="Settings"
        actions={
          <Button asChild variant="outline">
            <Link to={`/u/${profile.username}`}>View your page</Link>
          </Button>
        }
      />

      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault()
          void handleSave()
        }}
      >
        <Section title="Pictures" hint="These save as soon as you pick them.">
          <div>
            <BannerUpload
              bannerUrl={profile.banner_url}
              onUpload={async (file) => {
                const updated = await uploadBanner(user.id, file)
                setProfile(updated)
              }}
            />
            <div className="relative -mt-12 ml-4 w-fit">
              <AvatarUpload
                avatarUrl={profile.avatar_url}
                fallback={profile.username[0]?.toUpperCase() ?? '?'}
                onUpload={async (file) => {
                  const updated = await uploadAvatar(user.id, file)
                  setProfile(updated)
                }}
              />
            </div>
          </div>
        </Section>

        <Section title="About you" hint="Shown on your public page.">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="display-name">Display name</Label>
              <Input id="display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea id="bio" rows={4} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Favorite mediums</Label>
            <TagInput value={mediums} onChange={setMediums} placeholder="Oil painting, 3D…" />
          </div>
          <div className="space-y-2">
            <Label>Skills</Label>
            <TagInput value={skills} onChange={setSkills} placeholder="Perspective, color theory…" />
          </div>
        </Section>

        <Section title="Links" hint="Where else people can find your work.">
          <SocialLinksEditor value={socialLinks} onChange={setSocialLinks} />
        </Section>

        <Section title="Accent color" hint="Rings your picture on your public page.">
          <AccentColorPicker value={accentColor} onChange={setAccentColor} />
        </Section>

        <div className="sticky bottom-0 z-10 flex justify-end border-t-2 border-border bg-background py-4">
          <Button type="submit" variant="brand" disabled={saving || !username.trim()}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>

      <Section title="Account">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Email</p>
            <p className="mt-1 truncate text-muted-foreground">{user.email}</p>
          </div>
          <Button variant="outline" onClick={() => signOut()}>
            Sign out
          </Button>
        </div>
      </Section>
    </div>
  )
}
