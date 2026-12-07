'use client'

import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Check, X, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function FounderAttendancePage() {
  const data = useQuery(api.programme.attendanceForFounder)

  if (data === undefined) {
    return (
      <div className="space-y-6">
        <div>
          <Skeleton className="h-9 w-48 mb-2" />
          <Skeleton className="h-5 w-64" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight font-display">Attendance</h1>
        <p className="text-muted-foreground">Attendance records are not available.</p>
      </div>
    )
  }

  const { events, founders, totalFounders, myUserId } = data

  if (events.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-display">Attendance</h1>
          <p className="text-muted-foreground">Workshop and event attendance for your cohort</p>
        </div>
        <EmptyState
          icon={<UserCheck className="h-6 w-6" />}
          title="No events yet"
          description="Attendance records will appear once events have run."
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight font-display">Attendance</h1>
        <p className="text-muted-foreground">
          Workshop and event attendance for your cohort ({totalFounders} founders)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Event attendance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-6 px-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[160px]">Founder</TableHead>
                  {events.map((event) => (
                    <TableHead key={event._id} className="text-center min-w-[100px]">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium truncate max-w-[120px]">
                          {event.title}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-normal">
                          {new Date(event.date).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </div>
                      </div>
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {founders.map((founder) => (
                  <TableRow
                    key={founder.userId}
                    className={founder.userId === myUserId ? 'bg-primary/5' : undefined}
                  >
                    <TableCell>
                      <div>
                        <p className="font-medium text-sm">{founder.fullName}</p>
                        <p className="text-xs text-muted-foreground">{founder.startupName}</p>
                      </div>
                    </TableCell>
                    {events.map((event) => {
                      const attended = !!founder.byEvent[event._id]
                      return (
                        <TableCell key={event._id} className="text-center">
                          {attended ? (
                            <Check className="h-4 w-4 mx-auto text-green-600" />
                          ) : (
                            <X className="h-4 w-4 mx-auto text-muted-foreground/40" />
                          )}
                        </TableCell>
                      )
                    })}
                    <TableCell className="text-right">
                      <span
                        className={cn(
                          'text-sm font-medium',
                          founder.rate >= 0.75
                            ? 'text-green-600'
                            : founder.rate >= 0.5
                              ? 'text-amber-600'
                              : 'text-muted-foreground'
                        )}
                      >
                        {Math.round(founder.rate * 100)}%
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
