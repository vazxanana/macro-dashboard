# Astraea 200-point design acceptance plan

Scope: /tester only. Preserve existing trading engines, cost limits, saved strategies, access control and provider credentials. This is a backlog and acceptance checklist, not a claim that 200 tasks are finished. Current branch implements an initial visual cleanup, research focus mode and Pine line gutter. Mark each item complete only after code and browser evidence are reviewed. Earlier released features must be revalidated in the new layout.

## Application shell

- [ ] 001 — Remove website-sized title from workbench
- [ ] 002 — Use a single compact command row
- [ ] 003 — Keep common site navigation above workspace
- [ ] 004 — Use full viewport width
- [ ] 005 — Eliminate outer frame's decorative rim
- [ ] 006 — Remove outer rounded application frame
- [ ] 007 — Align application content to sidebar boundary
- [ ] 008 — Use predictable 12px panel spacing
- [ ] 009 — Fit status strip within viewport
- [ ] 010 — Keep floating assistant clear of controls

## Design tokens

- [ ] 011 — Define neutral charcoal background
- [ ] 012 — Define opaque primary surface
- [ ] 013 — Define elevated control surface
- [ ] 014 — Use a single subtle divider color
- [ ] 015 — Use one orange action accent
- [ ] 016 — Reserve green for positive results
- [ ] 017 — Reserve red for negative results
- [ ] 018 — Use amber for simulation and warnings
- [ ] 019 — Remove inherited decorative gradients
- [ ] 020 — Isolate workspace from shared page styling

## Typography

- [ ] 021 — Use consistent UI font
- [ ] 022 — Limit application heading to 22px
- [ ] 023 — Use medium-weight section headings
- [ ] 024 — Align numerical digits
- [ ] 025 — Use monospace for data values
- [ ] 026 — Standardize field labels
- [ ] 027 — Standardize table labels
- [ ] 028 — Use restrained uppercase labels
- [ ] 029 — Raise secondary-text contrast
- [ ] 030 — Eliminate conflicting global title rules

## Spacing

- [ ] 031 — Normalize panel padding
- [ ] 032 — Use consistent horizontal gutters
- [ ] 033 — Reduce title-to-content gap
- [ ] 034 — Align control baselines
- [ ] 035 — Normalize section separator margins
- [ ] 036 — Remove empty decorative wrappers
- [ ] 037 — Align toolbar groups
- [ ] 038 — Give paragraphs readable line length
- [ ] 039 — Remove double padding on research panel
- [ ] 040 — Use mobile-specific spacing

## Navigation

- [ ] 041 — Single main workspace sidebar
- [ ] 042 — Flat navigation instead of pills
- [ ] 043 — Make active state orange-accented
- [ ] 044 — Consistent 16px icons
- [ ] 045 — Align navigation text
- [ ] 046 — Separate workspace and research studies links
- [ ] 047 — Keep context tabs horizontal
- [ ] 048 — Show selected tool breadcrumb
- [ ] 049 — Preserve direct tool deep links
- [ ] 050 — Add compact sidebar collapse control

## Command bar

- [ ] 051 — Keep run action prominent
- [ ] 052 — Show current workspace name
- [ ] 053 — Place settings toggle beside run
- [ ] 054 — Keep AI battery in command row
- [ ] 055 — Use compact simulation status
- [ ] 056 — Prevent header wraps on laptop
- [ ] 057 — Keyboard discoverability for run
- [ ] 058 — Provide run-in-progress state
- [ ] 059 — Clarify cancel action
- [ ] 060 — Add command palette for tools

## Settings inspector

- [ ] 061 — Right-align inspector
- [ ] 062 — Make inspector independently scrollable
- [ ] 063 — Add hide/show settings control
- [ ] 064 — Restore settings without data loss
- [ ] 065 — Group market and dataset
- [ ] 066 — Group strategy logic
- [ ] 067 — Group exit model
- [ ] 068 — Group risk and execution
- [ ] 069 — Use custom disclosure chevrons
- [ ] 070 — Keep execution button accessible

## Form controls

- [ ] 071 — Consistent field heights
- [ ] 072 — Consistent control radius
- [ ] 073 — Readable dropdown text
- [ ] 074 — Custom select arrow
- [ ] 075 — Align paired inputs
- [ ] 076 — Remove native number spinners
- [ ] 077 — Show visible keyboard focus
- [ ] 078 — Show disabled-state contrast
- [ ] 079 — Style file chooser button
- [ ] 080 — Standardize checkbox and slider appearance

## Market workspace

- [ ] 081 — Chart-first layout
- [ ] 082 — Chart focus mode
- [ ] 083 — Large chart canvas
- [ ] 084 — Price axis readability
- [ ] 085 — Dashed subtle grid
- [ ] 086 — Consistent candle colors
- [ ] 087 — Clear market/timeframe context
- [ ] 088 — Show timestamp under chart
- [ ] 089 — Fit OHLC labels
- [ ] 090 — Add chart resize grip

## Empty and loading states

- [ ] 091 — Distinguish no data from live data
- [ ] 092 — Use illustrative chart placeholder
- [ ] 093 — Remove duplicate introduction copy
- [ ] 094 — Offer focused starting templates
- [ ] 095 — Align preset buttons
- [ ] 096 — Show useful empty library text
- [ ] 097 — Use consistent loading indicators
- [ ] 098 — Avoid fake chart values
- [ ] 099 — Show explicit error and retry states
- [ ] 100 — Design lightweight skeletons

## Performance metrics

- [ ] 101 — Replace five large tiles with strip
- [ ] 102 — Align metric labels
- [ ] 103 — Align metric values
- [ ] 104 — Use small consistent icons
- [ ] 105 — Remove duplicate chart metrics
- [ ] 106 — Keep max drawdown label unambiguous
- [ ] 107 — Use gain/loss semantic color
- [ ] 108 — Show prior-run comparison clearly
- [ ] 109 — Avoid arbitrary metric placeholders
- [ ] 110 — Improve small-screen metric wrapping

## Results workspace

- [ ] 111 — Separate summary from chart
- [ ] 112 — Make results navigation readable
- [ ] 113 — Provide summary tab
- [ ] 114 — Provide equity tab
- [ ] 115 — Provide long-short tab
- [ ] 116 — Provide statistics tab
- [ ] 117 — Provide validation tab
- [ ] 118 — Provide trades tab
- [ ] 119 — Preserve report export
- [ ] 120 — Convert jump links to actual tab panels

## Charts and analytical graphics

- [ ] 121 — Use consistent plot surface
- [ ] 122 — Reduce grid-line contrast
- [ ] 123 — Label price axis clearly
- [ ] 124 — Improve equity legend
- [ ] 125 — Differentiate benchmark line
- [ ] 126 — Use consistent line weights
- [ ] 127 — Improve cursor/readout styling
- [ ] 128 — Avoid clipped chart annotations
- [ ] 129 — Add responsive resizing on panel change
- [ ] 130 — Add chart fullscreen option

## Research catalogue

- [ ] 131 — Group strategy development tools
- [ ] 132 — Group indicator tools
- [ ] 133 — Group validation tools
- [ ] 134 — Group execution/data tools
- [ ] 135 — Keep catalogue searchable
- [ ] 136 — Remove redundant tool description blocks
- [ ] 137 — Use compact tool rows
- [ ] 138 — Keep selected tool visually distinct
- [ ] 139 — Add focus-mode catalogue toggle
- [ ] 140 — Restore catalogue from All tools

## Editors

- [ ] 141 — Pine editor line-number gutter
- [ ] 142 — Synchronize gutter on scroll
- [ ] 143 — Synchronize gutter on text edit
- [ ] 144 — Synchronize gutter on example loads
- [ ] 145 — Show live line count
- [ ] 146 — Use monospace editor font
- [ ] 147 — Match editor and gutter line heights
- [ ] 148 — Use horizontal scroll without code wrap
- [ ] 149 — Provide larger code editing area
- [ ] 150 — Add syntax highlighting with accessible fallback

## AI workspace

- [ ] 151 — Separate strategy idea from code generation
- [ ] 152 — Keep draft preview distinct from applied code
- [ ] 153 — Make code-generation action visually primary
- [ ] 154 — Label AI request state
- [ ] 155 — Keep usage battery accurate
- [ ] 156 — Keep budget detail in popover
- [ ] 157 — Explain local vs provider allowance
- [ ] 158 — Show reset without consuming requests
- [ ] 159 — Make error messages actionable
- [ ] 160 — Design a dedicated prompt/response split pane

## Strategy library

- [ ] 161 — Separate saved strategy list from creation form
- [ ] 162 — Keep search readily accessible
- [ ] 163 — Keep sorting readily accessible
- [ ] 164 — Show version information
- [ ] 165 — Use aligned row actions
- [ ] 166 — Use consistent load action
- [ ] 167 — Distinguish destructive action
- [ ] 168 — Show strategy context in each row
- [ ] 169 — Provide readable empty search state
- [ ] 170 — Replace card list with sortable data table

## Tables and data density

- [ ] 171 — Consistent table header typography
- [ ] 172 — Use tabular numbers
- [ ] 173 — Add subtle row separators
- [ ] 174 — Use row hover feedback
- [ ] 175 — Keep trade outcome colors meaningful
- [ ] 176 — Align numeric columns
- [ ] 177 — Make trade filters compact
- [ ] 178 — Keep table overflow contained
- [ ] 179 — Keep exports close to table
- [ ] 180 — Add sticky headers for long result tables

## Responsive and accessibility

- [ ] 181 — Test 1366px desktop
- [ ] 182 — Test 390px mobile
- [ ] 183 — Add 1280x720 screenshot gate
- [ ] 184 — Add 1920x1080 screenshot gate
- [ ] 185 — Use 44px touch controls
- [ ] 186 — Keep controls keyboard accessible
- [ ] 187 — Respect reduced-motion preference
- [ ] 188 — Avoid color-only selection cues
- [ ] 189 — Keep hidden controls truly hidden
- [ ] 190 — Check accessible text contrast

## Visual QA and maintenance

- [ ] 191 — Capture real browser screenshots
- [ ] 192 — Review initial backtest screenshot
- [ ] 193 — Review code-editor screenshot
- [ ] 194 — Review results screenshot
- [ ] 195 — Check viewport overflow
- [ ] 196 — Check JavaScript errors
- [ ] 197 — Assert compact heading geometry
- [ ] 198 — Assert focus-mode chart expansion
- [ ] 199 — Document remaining CSS conflicts
- [ ] 200 — Consolidate obsolete styles after regressions

## Release gate

Run desktop and mobile fixtures, inspect screenshots at common laptop and desktop resolutions, check all existing function and access-control flows, and deploy only a validated candidate. Do not count CSS declarations as completed improvements.
