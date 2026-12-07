'use client'

import { useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { GraduationCap, Linkedin, ExternalLink, Search } from 'lucide-react'

export default function FounderAlumniPage() {
  const [query, setQuery] = useState('')
  const [relevantToMe, setRelevantToMe] = useState(false)
  const result = useQuery(api.programme.searchAlumni, { query, relevantToMe })

  if (result === undefined) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-9 w-48 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      </div>
    )
  }

  const { results, total } = result

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight font-display">Alumni Directory</h1>
        <p className="text-muted-foreground">
          {total} alumn{total === 1 ? 'us' : 'ni'} from the Accelerate ME community
        </p>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, company, sector, tags..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch id="relevant" checked={relevantToMe} onCheckedChange={setRelevantToMe} />
          <Label htmlFor="relevant" className="text-sm text-muted-foreground">
            Relevant to me
          </Label>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No alumni found"
          description={query ? 'Try a different search term.' : 'The alumni directory is empty.'}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((alumnus) => (
            <Card key={alumnus._id} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{alumnus.fullName}</h3>
                    <p className="text-sm text-muted-foreground">
                      {alumnus.role} @ {alumnus.company}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-xs">
                    {alumnus.cohortLabel ?? `Cohort ${(alumnus.year ?? 0) - 2013}`}
                  </Badge>
                </div>

                {alumnus.description && (
                  <p className="mt-3 text-sm text-muted-foreground line-clamp-3">
                    {alumnus.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {alumnus.sector && (
                    <Badge variant="outline" className="text-xs">
                      {alumnus.sector}
                    </Badge>
                  )}
                  {alumnus.location && (
                    <Badge variant="outline" className="text-xs">
                      {alumnus.location}
                    </Badge>
                  )}
                  {(alumnus.tags ?? []).slice(0, 4).map((tag) => (
                    <Badge key={tag} variant="outline" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>

                <div className="mt-auto flex items-center gap-2 pt-4">
                  {alumnus.linkedinUrl && (
                    <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                      <a
                        href={alumnus.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1"
                      >
                        <Linkedin className="h-3.5 w-3.5" />
                        LinkedIn
                      </a>
                    </Button>
                  )}
                  {alumnus.companyUrl && (
                    <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                      <a
                        href={alumnus.companyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Company
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
