'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation } from 'convex/react'
import { api } from '@/convex/_generated/api'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  founderPersonalInfoSchema,
  startupProfileSchema,
  bankDetailsSchema,
  type FounderPersonalInfoFormData,
  type StartupProfileFormData,
  type BankDetailsFormData,
} from '@/lib/schemas'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ChevronLeft, ChevronRight, Check, AlertCircle, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import {
  CATEGORY_INFO,
  CATEGORY_QUESTIONS,
  categorizeStartup,
} from '@/convex/lib/startupCategories'

// In the offline demo, form checks are off so you can click Next without
// filling in the fields.
const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'

type OnboardingStep = 'personal' | 'startup' | 'category' | 'programme' | 'bank'

/** Map snake_case form fields to camelCase for Convex. */
function mapPersonalInfo(data: FounderPersonalInfoFormData) {
  return {
    addressLine1: data.address_line1,
    addressLine2: data.address_line2 || undefined,
    city: data.city,
    postcode: data.postcode,
    country: data.country,
    phone: data.phone,
    bio: data.bio || undefined,
    linkedinUrl: data.linkedin_url || undefined,
    xUrl: data.x_url || undefined,
  }
}

function mapStartupProfile(data: StartupProfileFormData) {
  return {
    oneLiner: data.one_liner,
    description: data.description,
    companyUrl: data.company_url || undefined,
    productUrl: data.product_url || undefined,
    industry: data.industry,
    location: data.location,
    initialCustomers: data.initial_customers,
    initialRevenue: data.initial_revenue,
  }
}

function mapBankDetails(data: BankDetailsFormData) {
  return {
    accountHolderName: data.account_holder_name,
    sortCode: data.sort_code,
    accountNumber: data.account_number,
    bankName: data.bank_name || undefined,
  }
}

export default function OnboardingPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState<OnboardingStep>('personal')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showBankSkipWarning, setShowBankSkipWarning] = useState(false)

  // Store completed step data
  const [personalData, setPersonalData] = useState<FounderPersonalInfoFormData | null>(null)
  const [startupData, setStartupData] = useState<StartupProfileFormData | null>(null)
  const [categoryAnswers, setCategoryAnswers] = useState<Record<string, string>>({})
  const [kickoffRegistered, setKickoffRegistered] = useState(false)
  const [startupSchoolEnrolled, setStartupSchoolEnrolled] = useState(false)

  // Convex queries and mutations
  const bankStatusResult = useQuery(api.founderOnboarding.bankStatus)
  const startupProfileResult = useQuery(api.founderOnboarding.startupProfileStatus)
  const completeOnboarding = useMutation(api.founderOnboarding.complete)

  const hasBankDetails = bankStatusResult?.hasBankDetails ?? null
  const hasStartupProfile = startupProfileResult?.hasStartupProfile ?? null
  const hasCategory = startupProfileResult?.hasCategory ?? null
  const isCheckingBankStatus = bankStatusResult === undefined

  // Forms for each step
  const personalForm = useForm<FounderPersonalInfoFormData>({
    resolver: IS_DEMO ? undefined : zodResolver(founderPersonalInfoSchema),
    defaultValues: {
      address_line1: '',
      address_line2: '',
      city: '',
      postcode: '',
      country: 'United Kingdom',
      phone: '',
      bio: '',
      linkedin_url: '',
      x_url: '',
    },
  })

  const startupForm = useForm<StartupProfileFormData>({
    resolver: IS_DEMO ? undefined : zodResolver(startupProfileSchema),
    defaultValues: {
      one_liner: '',
      description: '',
      company_url: '',
      product_url: '',
      industry: '',
      location: 'Manchester, UK',
      initial_customers: undefined,
      initial_revenue: undefined,
    },
  })

  const bankForm = useForm<BankDetailsFormData>({
    resolver: IS_DEMO ? undefined : zodResolver(bankDetailsSchema),
    defaultValues: {
      account_holder_name: '',
      sort_code: '',
      account_number: '',
      bank_name: '',
    },
  })

  const steps: Array<{ key: OnboardingStep; title: string; description: string }> = [
    { key: 'personal', title: 'Personal Information', description: 'Tell us about yourself' },
    { key: 'startup', title: 'Startup Profile', description: 'Tell us about your startup' },
    { key: 'category', title: 'Business Type', description: 'How we measure progress' },
    { key: 'programme', title: 'Programme', description: 'Kickoff & Startup School' },
    { key: 'bank', title: 'Bank Details', description: 'Add your payment information' },
  ]

  const currentStepIndex = steps.findIndex((s) => s.key === currentStep)

  // Determine step states
  const getStepState = (index: number) => {
    if (index < currentStepIndex) return 'completed'
    if (index === currentStepIndex) return 'current'
    // Startup step is pre-completed if another founder already filled it
    if (steps[index].key === 'startup' && hasStartupProfile === true) return 'completed'
    if (steps[index].key === 'category' && hasCategory === true) return 'completed'
    // Bank step is pre-completed if startup already has bank details
    if (steps[index].key === 'bank' && hasBankDetails === true) return 'completed'
    return 'upcoming'
  }

  async function handlePersonalNext(data: FounderPersonalInfoFormData) {
    setPersonalData(data)
    if (hasStartupProfile === true) {
      // Startup profile already filled by a co-founder
      setCurrentStep(hasCategory === true ? 'programme' : 'category')
    } else {
      setCurrentStep('startup')
    }
  }

  async function handleStartupNext(data: StartupProfileFormData) {
    setStartupData(data)
    setCurrentStep(hasCategory === true ? 'programme' : 'category')
  }

  function handleCategoryNext() {
    if (!IS_DEMO && CATEGORY_QUESTIONS.some((q) => !categoryAnswers[q.id])) {
      setError('Please answer every question so we can measure you fairly')
      return
    }
    setError(null)
    setCurrentStep('programme')
  }

  async function handleProgrammeNext() {
    // Skip bank step if bank details already exist
    if (hasBankDetails === true) {
      await submitOnboarding(startupData ?? undefined, undefined)
    } else {
      setCurrentStep('bank')
    }
  }

  async function submitOnboarding(
    startup: StartupProfileFormData | undefined,
    bank: BankDetailsFormData | undefined
  ) {
    const personal = personalData
    if (!personal) {
      setError('Please complete all previous steps')
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      await completeOnboarding({
        founderInfo: mapPersonalInfo(personal),
        startupProfile: startup ? mapStartupProfile(startup) : undefined,
        bankDetails: bank ? mapBankDetails(bank) : undefined,
        categoryAnswers: hasCategory === true ? undefined : categoryAnswers,
        kickoffRegistered,
        startupSchoolEnrolled,
      })

      toast.success('Onboarding completed!')
      router.push('/founder/dashboard')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleBankSubmit(data: BankDetailsFormData) {
    // In the demo, empty bank fields count as "no bank details".
    const bankIsEmpty = !data.account_holder_name && !data.sort_code && !data.account_number
    await submitOnboarding(startupData ?? undefined, IS_DEMO && bankIsEmpty ? undefined : data)
  }

  function handleSkipBank() {
    setShowBankSkipWarning(true)
  }

  async function confirmSkipBank() {
    setShowBankSkipWarning(false)
    await submitOnboarding(startupData ?? undefined, undefined)
  }

  function handleBack() {
    setError(null)
    // Walk back over steps a co-founder already completed.
    const order: OnboardingStep[] = ['personal', 'startup', 'category', 'programme', 'bank']
    let i = order.indexOf(currentStep) - 1
    while (i > 0) {
      const key = order[i]
      if (key === 'startup' && hasStartupProfile === true) i--
      else if (key === 'category' && hasCategory === true) i--
      else break
    }
    setCurrentStep(order[Math.max(0, i)])
  }

  const previewCategory = CATEGORY_QUESTIONS.every((q) => categoryAnswers[q.id])
    ? categorizeStartup(categoryAnswers)
    : null
  const kickoffLumaUrl = startupProfileResult?.kickoffLumaUrl ?? null
  const startupSchoolUrl = startupProfileResult?.startupSchoolUrl ?? 'https://www.startupschool.org'

  return (
    <div className="py-6">
      <div>
        <div className="mb-8">
          <h1 className="text-3xl font-bold font-display mb-2">Welcome to Accelerate ME!</h1>
          <p className="text-muted-foreground">
            Let's get you set up. This should only take a few minutes.
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-12">
          <div className="relative flex items-start justify-between">
            {/* Connecting Lines Background */}
            <div className="absolute top-5 left-[10%] right-[10%] h-0.5 bg-muted-foreground/20" />

            {/* Completed Progress Line */}
            {currentStepIndex > 0 && (
              <div
                className="absolute top-5 left-[10%] h-0.5 bg-primary transition-all duration-300"
                style={{
                  width: `${(currentStepIndex / (steps.length - 1)) * 80}%`,
                }}
              />
            )}

            {/* Steps */}
            {steps.map((step, index) => {
              const state = getStepState(index)
              const isCompleted = state === 'completed'
              const isCurrent = state === 'current'

              return (
                <div key={step.key} className="relative z-10 flex flex-col items-center flex-1">
                  {/* Step Circle */}
                  <div className="bg-background p-1">
                    <div
                      className={`flex h-10 w-10 items-center justify-center border-2 transition-all ${
                        isCompleted
                          ? 'border-primary bg-primary text-primary-foreground'
                          : isCurrent
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-muted-foreground/30 bg-muted/30 text-muted-foreground/50'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <span
                          className={`text-sm font-semibold ${isCurrent ? 'text-primary' : 'text-muted-foreground/50'}`}
                        >
                          {index + 1}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Step Label */}
                  <div className="mt-3 text-center max-w-[120px]">
                    <div
                      className={`text-sm font-medium ${
                        isCompleted || isCurrent ? 'text-primary' : 'text-muted-foreground/50'
                      }`}
                    >
                      {step.title}
                    </div>
                    <div
                      className={`mt-1 text-xs ${
                        isCompleted || isCurrent
                          ? 'text-muted-foreground'
                          : 'text-muted-foreground/40'
                      }`}
                    >
                      {step.description}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-destructive/10 p-4 text-sm text-destructive">{error}</div>
        )}

        {/* Step 1: Personal Information */}
        {currentStep === 'personal' && (
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>We need your contact details and address</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...personalForm}>
                <form
                  onSubmit={personalForm.handleSubmit(handlePersonalNext)}
                  className="space-y-6"
                >
                  <FormField
                    control={personalForm.control}
                    name="address_line1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address Line 1</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Main Street" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={personalForm.control}
                    name="address_line2"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address Line 2 (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="Apartment, suite, etc." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={personalForm.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <Input placeholder="London" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={personalForm.control}
                      name="postcode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Postcode</FormLabel>
                          <FormControl>
                            <Input placeholder="SW1A 1AA" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={personalForm.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <FormControl>
                          <Input placeholder="United Kingdom" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={personalForm.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input placeholder="+44 7700 900000" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={personalForm.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bio (Optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Tell us a bit about yourself..."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Share your background, expertise, or what you're passionate about
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={personalForm.control}
                    name="linkedin_url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>LinkedIn URL (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="https://linkedin.com/in/yourprofile" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={personalForm.control}
                    name="x_url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>X (Twitter) URL (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="https://x.com/yourhandle" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end">
                    <Button type="submit">
                      Next
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Startup Profile */}
        {currentStep === 'startup' && (
          <Card>
            <CardHeader>
              <CardTitle>Startup Profile</CardTitle>
              <CardDescription>Tell us about your startup</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...startupForm}>
                <form onSubmit={startupForm.handleSubmit(handleStartupNext)} className="space-y-6">
                  <FormField
                    control={startupForm.control}
                    name="one_liner"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>One-Liner</FormLabel>
                        <FormControl>
                          <Input placeholder="We help X do Y by Z" maxLength={100} {...field} />
                        </FormControl>
                        <FormDescription>
                          A short, punchy description of what your startup does (max 100 characters)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={startupForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Provide a detailed description of your startup, the problem you're solving, and your solution..."
                            className="min-h-[150px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={startupForm.control}
                      name="company_url"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Website (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="https://yourcompany.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={startupForm.control}
                      name="product_url"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Product URL (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="https://app.yourproduct.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={startupForm.control}
                      name="industry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Industry</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., FinTech, HealthTech, SaaS" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={startupForm.control}
                      name="location"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Location</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., London, UK" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={startupForm.control}
                      name="initial_customers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initial Customers (Optional)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="0"
                              {...field}
                              value={field.value ?? ''}
                              onChange={(e) => {
                                const value = e.target.value
                                field.onChange(value === '' ? undefined : parseInt(value))
                              }}
                            />
                          </FormControl>
                          <FormDescription>Number of customers at program start</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={startupForm.control}
                      name="initial_revenue"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Initial Revenue (GBP, Optional)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="0"
                              {...field}
                              value={field.value ?? ''}
                              onChange={(e) => {
                                const value = e.target.value
                                field.onChange(value === '' ? undefined : parseFloat(value))
                              }}
                            />
                          </FormControl>
                          <FormDescription>Monthly revenue at program start</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex gap-4">
                    <Button type="button" variant="outline" onClick={handleBack}>
                      <ChevronLeft className="mr-2 h-4 w-4" />
                      Back
                    </Button>
                    <Button type="submit">
                      Next
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Business Type */}
        {currentStep === 'category' && (
          <Card>
            <CardHeader>
              <CardTitle>Business Type</CardTitle>
              <CardDescription>
                A few quick questions so the leaderboard judges you on the numbers that matter for
                your type of business.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {CATEGORY_QUESTIONS.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-medium">
                    {qi + 1}. {q.question}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((option) => {
                      const selected = categoryAnswers[q.id] === option.value
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            setCategoryAnswers((a) => ({ ...a, [q.id]: option.value }))
                          }
                          className={`flex items-center gap-2 border px-3 py-2.5 text-left text-sm transition-colors ${
                            selected
                              ? 'border-primary bg-primary/10 text-primary'
                              : 'hover:bg-muted/50'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                              selected ? 'border-primary bg-primary text-primary-foreground' : ''
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" />}
                          </span>
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}

              {previewCategory && (
                <div className="border bg-muted/40 p-4 text-sm">
                  <p className="font-medium">
                    You&apos;ll be measured as: {CATEGORY_INFO[previewCategory].label}
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Leaderboard focus: {CATEGORY_INFO[previewCategory].metrics}. The programme team
                    can adjust this if it doesn&apos;t fit.
                  </p>
                </div>
              )}

              <div className="flex gap-4">
                <Button type="button" variant="outline" onClick={handleBack}>
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button type="button" onClick={handleCategoryNext}>
                  Next
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Programme */}
        {currentStep === 'programme' && (
          <Card>
            <CardHeader>
              <CardTitle>Programme</CardTitle>
              <CardDescription>
                Two quick sign-ups to finish your Check-In. You can also tick these off later from
                your dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  key: 'kickoff',
                  title: 'Sign up for Kickoff Drinks',
                  description: 'Register on Luma for the introduction drinks with your cohort.',
                  href: kickoffLumaUrl,
                  linkLabel: 'Open Luma',
                  checked: kickoffRegistered,
                  setChecked: setKickoffRegistered,
                },
                {
                  key: 'startupSchool',
                  title: 'Enrol in YC Startup School',
                  description: 'The free YC course runs alongside the programme.',
                  href: startupSchoolUrl,
                  linkLabel: 'Open Startup School',
                  checked: startupSchoolEnrolled,
                  setChecked: setStartupSchoolEnrolled,
                },
              ].map((task) => (
                <div
                  key={task.key}
                  className={`flex items-center gap-4 border px-4 py-3 ${task.checked ? 'border-green-200 bg-green-50/50' : ''}`}
                >
                  <button
                    type="button"
                    aria-label={`Mark ${task.title} as done`}
                    onClick={() => task.setChecked(!task.checked)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                      task.checked
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    }`}
                  >
                    {task.checked && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground">{task.description}</p>
                  </div>
                  {task.href && (
                    <Button variant="outline" size="sm" asChild>
                      <a
                        href={task.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => task.setChecked(true)}
                        className="inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {task.linkLabel} <ExternalLink className="h-3 w-3" />
                      </a>
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex gap-4 pt-2">
                <Button type="button" variant="outline" onClick={handleBack}>
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button type="button" onClick={handleProgrammeNext} disabled={isSubmitting}>
                  {hasBankDetails === true
                    ? isSubmitting
                      ? 'Completing...'
                      : 'Complete Onboarding'
                    : 'Next'}
                  {hasBankDetails === true ? (
                    !isSubmitting && <Check className="ml-2 h-4 w-4" />
                  ) : (
                    <ChevronRight className="ml-2 h-4 w-4" />
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 5: Bank Details */}
        {currentStep === 'bank' && !isCheckingBankStatus && (
          <Card>
            <CardHeader>
              <CardTitle>Bank Details</CardTitle>
              <CardDescription>
                Add your bank account details to receive funding disbursements
              </CardDescription>
            </CardHeader>
            <CardContent>
              {hasBankDetails === false && (
                <div className="mb-6 bg-amber-50 border border-amber-200 p-4">
                  <div className="flex items-start">
                    <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 mr-3 flex-shrink-0" />
                    <div className="text-sm text-amber-900">
                      <p className="font-medium mb-1">Bank details not set up yet</p>
                      <p className="text-amber-800">
                        You haven't set up bank details for your startup. Only one founder needs to
                        complete this step - once one founder adds the bank details, other founders
                        won't need to.
                      </p>
                    </div>
                  </div>
                </div>
              )}
              <Form {...bankForm}>
                <form onSubmit={bankForm.handleSubmit(handleBankSubmit)} className="space-y-6">
                  <FormField
                    control={bankForm.control}
                    name="account_holder_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Account Holder Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormDescription>Name as it appears on the bank account</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={bankForm.control}
                      name="sort_code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sort Code</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="12-34-56"
                              {...field}
                              onChange={(e) => {
                                // Auto-format sort code
                                let value = e.target.value.replace(/\D/g, '')
                                if (value.length > 2)
                                  value = value.slice(0, 2) + '-' + value.slice(2)
                                if (value.length > 5)
                                  value = value.slice(0, 5) + '-' + value.slice(5, 7)
                                field.onChange(value)
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={bankForm.control}
                      name="account_number"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Account Number</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="12345678"
                              maxLength={8}
                              {...field}
                              onChange={(e) => {
                                // Only allow digits
                                const value = e.target.value.replace(/\D/g, '').slice(0, 8)
                                field.onChange(value)
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={bankForm.control}
                    name="bank_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bank Name (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Barclays, HSBC, Lloyds" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="bg-blue-50 p-4 text-sm text-blue-900">
                    <p className="font-medium mb-1">Your data is secure</p>
                    <p className="text-blue-800">
                      Your bank details are encrypted and stored securely. They will only be used
                      for legitimate funding disbursements.
                    </p>
                  </div>

                  <div className="flex gap-4">
                    <Button type="button" variant="outline" onClick={handleBack}>
                      <ChevronLeft className="mr-2 h-4 w-4" />
                      Back
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSkipBank}
                      disabled={isSubmitting}
                    >
                      Skip for Now
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Completing...' : 'Complete Onboarding'}
                      {!isSubmitting && <Check className="ml-2 h-4 w-4" />}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}
        {/* Bank Skip Warning Dialog */}
        <Dialog open={showBankSkipWarning} onOpenChange={setShowBankSkipWarning}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Bank details required for funding</DialogTitle>
              <DialogDescription>
                You can complete onboarding without bank details, but you won&apos;t be able to
                receive any funding disbursements until you set them up in Settings.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowBankSkipWarning(false)}>
                Go Back
              </Button>
              <Button onClick={confirmSkipBank} disabled={isSubmitting}>
                {isSubmitting ? 'Completing...' : 'Continue Without Bank Details'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
