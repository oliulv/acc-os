// Imported first by the demo provider: Convex warns when server functions are
// loaded in a browser unless this flag is set. In demo mode that's the point.
if (typeof window !== 'undefined') {
  ;(
    window as unknown as { __convexAllowFunctionsInBrowser: boolean }
  ).__convexAllowFunctionsInBrowser = true
}
export {}
