// Mirrors the Rust props of the analytics dashboard (src/analytics/reports/*, src/http/handlers/analytics/*).
// Dates are `YYYY-MM-DD` strings; timestamps are RFC 3339 UTC strings; rates are ratios (0..1); durations are ms.

export type Role = 'admin' | 'analyst' | 'viewer' | 'editor' | 'staff';
export type PermissionName = 'analytics.view' | 'analytics.export' | 'users.manage' | 'news.manage' | 'seasons.manage';

/** Shared `auth` prop (HandleInertiaRequests::share). */
export interface AuthProp {
    user: { id: number; name: string; email: string; role: Role } | null;
    permissions: PermissionName[];
}

/** Shared props on every page: `name`, `status` (session flash), `auth`, and what the public menu lists. */
export interface SharedProps {
    name: string;
    status: string | null;
    auth: AuthProp;
    /** Missing on an error page when the shared props could not be resolved. */
    menu?: {
        stores: StoreLink[];
        guides: { slug: string; title: string }[];
    };
}

/** What the menu shows of a store: its name, under its city. */
export interface StoreLink {
    slug: string;
    name: string;
    city: string;
}

export type Period = 'today' | 'yesterday' | '7d' | '28d' | '30d' | '90d' | '12m' | 'mtd' | 'ytd' | 'custom';
export type Compare = 'previous' | 'year' | 'none';
export type Granularity = 'hour' | 'day' | 'week' | 'month';
export type GranularityMode = 'auto' | Granularity;
export type VisitorType = 'new' | 'returning';
export type Device = 'desktop' | 'mobile' | 'tablet';
export type ChannelKey = 'paid' | 'organic_search' | 'social' | 'referral' | 'email' | 'campaign' | 'direct';
export type VisitorSort =
    | 'id'
    | 'firstSeenAt'
    | 'lastSeenAt'
    | 'sessions'
    | 'pageviews'
    | 'engagedMs'
    | 'conversions'
    | 'firstChannel'
    | 'firstSource'
    | 'device'
    | 'browser'
    | 'country'
    | 'city';
export type ExportReport =
    | 'overview'
    | 'channels'
    | 'sources'
    | 'campaigns'
    | 'pages'
    | 'events'
    | 'visitors'
    | 'sessions';
export type ExportFormat = 'csv' | 'xlsx';

/** Query string parameters (snake_case) accepted by every report page and by the export. */
export interface FilterQuery {
    period?: Period;
    from?: string;
    to?: string;
    compare?: Compare;
    granularity?: GranularityMode;
    channel?: string;
    source?: string;
    medium?: string;
    campaign?: string;
    device?: Device;
    browser?: string;
    os?: string;
    country?: string;
    landing?: string;
    visitor_type?: VisitorType;
    goal?: string;
    q?: string;
    sort?: VisitorSort;
    dir?: 'asc' | 'desc';
    page?: number;
    per_page?: 25 | 50 | 100;
    converted?: 'yes' | 'no';
}

/** Segment filters as echoed in `filters` (camelCase). */
export interface Segment {
    channel: string | null;
    source: string | null;
    medium: string | null;
    campaign: string | null;
    device: string | null;
    browser: string | null;
    os: string | null;
    country: string | null;
    landing: string | null;
    visitorType: VisitorType | null;
    goal: string | null;
}

/** `filters` prop: normalized filters (ReportFilters). */
export interface ReportFilters extends Segment {
    period: Period;
    from: string;
    to: string;
    compare: Compare;
    compareFrom: string | null;
    compareTo: string | null;
    granularity: Granularity;
    granularityMode: GranularityMode;
    q: string | null;
    sort: string;
    dir: 'asc' | 'desc';
    page: number;
    perPage: number;
    converted: 'yes' | 'no' | null;
    /** Earliest date whose raw data is still kept (YYYY-MM-DD); older dates were pruned. */
    retainedFrom: string | null;
}

export interface Choice {
    value: string;
    label: string;
}

/** `options` prop: filter dropdown values present in the range. */
export interface FilterOptions {
    channels: Choice[];
    sources: Choice[];
    mediums: Choice[];
    campaigns: Choice[];
    devices: Choice[];
    browsers: Choice[];
    os: Choice[];
    countries: Choice[];
    goals: Choice[];
}

/** Props shared by every report page (`options` is lazy: absent on partial reloads that don't ask for it). */
export interface ReportPageProps {
    filters: ReportFilters;
    options?: FilterOptions;
}

export interface Metrics {
    visitors: number;
    newVisitors: number;
    sessions: number;
    pageviews: number;
    engagedSessions: number;
    bounces: number;
    conversions: number;
    convertedSessions: number;
    avgDurationMs: number;
    engagementRate: number;
    bounceRate: number;
    conversionRate: number;
    share: number;
}

export interface DimensionRow extends Metrics {
    value: string;
    label: string;
}

export interface SourceRow extends Metrics {
    source: string;
    medium: string;
}

export interface CampaignRow extends Metrics {
    campaign: string;
    source: string;
    medium: string;
    term: string;
    content: string;
}

export interface RegionRow extends Metrics {
    country: string;
    region: string;
}

export interface CityRow extends Metrics {
    country: string;
    region: string;
    city: string;
}

export interface Kpi {
    value: number;
    previous: number | null;
    delta: number | null;
    series: number[];
}

export interface Kpis {
    totalVisitors: Kpi;
    uniqueVisitors: Kpi;
    newVisitors: Kpi;
    returningVisitors: Kpi;
    sessions: Kpi;
    pageviews: Kpi;
    avgDurationMs: Kpi;
    bounceRate: Kpi;
    engagementRate: Kpi;
    conversions: Kpi;
    conversionRate: Kpi;
    anonymousShare: number;
}

export interface TrendPoint {
    /** `YYYY-MM-DD` bucket start, or `YYYY-MM-DDTHH:00` when hourly. */
    date: string;
    visitors: number;
    sessions: number;
    pageviews: number;
    conversions: number;
}

export interface Trend {
    granularity: Granularity;
    points: TrendPoint[];
    /** Comparison window, aligned with `points` by index. */
    comparison: TrendPoint[];
}

export interface ChannelTrend {
    granularity: Granularity;
    channels: Choice[];
    points: { date: string; channels: Record<string, number> }[];
}

export interface LoyaltyShare {
    visitors: number;
    sessions: number;
    share: number;
}

export interface NewVsReturning {
    new: LoyaltyShare;
    returning: LoyaltyShare;
    trend: { date: string; new: number; returning: number }[];
}

export interface HeatCell {
    /** 1-7, Monday = 1. */
    dow: number;
    hour: number;
    sessions: number;
}

export interface Heatmap {
    cells: HeatCell[];
    max: number;
}

export interface PageRow {
    path: string;
    title: string;
    views: number;
    uniqueVisitors: number;
    avgEngagedMs: number;
    entries: number;
    exits: number;
    exitRate: number;
    avgScroll: number;
}

export interface InteractionRow {
    name: string;
    label: string;
    /** Goal key, or '' when the click doesn't convert. */
    goal: string;
    clicks: number;
    sessions: number;
}

export interface SectionRow {
    section: string;
    views: number;
    sessions: number;
    share: number;
}

export interface FlowRow {
    fromPath: string;
    toPath: string;
    transitions: number;
}

export interface GoalCard {
    key: string;
    label: string;
    primary: boolean;
    conversions: number;
    convertedSessions: number;
    conversionRate: number;
    previousConversions: number | null;
    delta: number | null;
}

export interface ConversionPoint {
    date: string;
    total: number;
    goals: Record<string, number>;
}

export interface FunnelStep {
    key: string;
    label: string;
    sessions: number;
    rateFromStart: number;
    rateFromPrevious: number;
    dropOff: number;
}

export interface ConversionRow {
    value: string;
    goal: string;
    conversions: number;
    sessions: number;
}

export interface ConversionBreakdowns {
    byChannel: DimensionRow[];
    byCampaign: DimensionRow[];
    byLanding: DimensionRow[];
    byPage: ConversionRow[];
    byLabel: ConversionRow[];
}

export interface ActiveSession {
    id: string;
    visitorId: string;
    currentPath: string;
    pageviews: number;
    device: string;
    browser: string;
    country: string;
    region: string;
    city: string;
    channel: string;
    source: string;
    startedAt: string;
    lastActivityAt: string;
}

export interface MinutePoint {
    at: string;
    /** `HH:MM` in the reporting timezone. */
    label: string;
    pageviews: number;
}

export interface LiveEvent {
    id: number;
    kind: string;
    name: string;
    path: string;
    label: string;
    section: string;
    goal: string;
    occurredAt: string;
    sessionId: string;
    visitorId: string;
    device: string;
    country: string;
    city: string;
}

export interface Realtime {
    activeVisitors: number;
    activeSessions: ActiveSession[];
    minutes: MinutePoint[];
    events: LiveEvent[];
    today: { visitors: number; sessions: number; pageviews: number; conversions: number };
    generatedAt: string;
}

export interface VisitorRow {
    id: string;
    isAnonymous: boolean;
    firstSeenAt: string;
    lastSeenAt: string;
    sessions: number;
    pageviews: number;
    engagedMs: number;
    conversions: number;
    firstChannel: string;
    firstSource: string;
    firstCampaign: string;
    firstLandingPath: string;
    device: string;
    browser: string;
    os: string;
    country: string;
    region: string;
    city: string;
}

export interface PaginatorLink {
    url: string | null;
    /** May contain HTML entities (`&laquo;`). */
    label: string;
    page?: number | null;
    active: boolean;
}

/** laravel::pagination::Paginator JSON (flat, snake_case). */
export interface Paginator<T> {
    current_page: number;
    data: T[];
    first_page_url: string;
    from: number | null;
    last_page: number;
    last_page_url: string;
    links: PaginatorLink[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
}

export interface AnalyticsVisitor {
    id: string;
    isAnonymous: boolean;
    firstSeenAt: string;
    lastSeenAt: string;
    firstLocalDate: string;
    sessionsCount: number;
    pageviewsCount: number;
    eventsCount: number;
    conversionsCount: number;
    engagedMs: number;
    firstChannel: string;
    firstSource: string;
    firstMedium: string;
    firstCampaign: string;
    firstReferrerHost: string;
    firstLandingPath: string;
    device: string;
    browser: string;
    os: string;
    country: string;
    region: string;
    city: string;
    createdAt: string;
    updatedAt: string;
}

export interface AnalyticsSession {
    id: string;
    visitorId: string;
    sessionNumber: number;
    isReturning: boolean;
    consent: 'granted' | 'anonymous';
    startedAt: string;
    lastActivityAt: string;
    durationMs: number;
    localDate: string;
    localHour: number;
    localDow: number;
    entryPath: string;
    exitPath: string;
    pageviews: number;
    interactions: number;
    engagedMs: number;
    maxScroll: number;
    isEngaged: boolean;
    isBounce: boolean;
    conversions: number;
    converted: boolean;
    channel: string;
    source: string;
    medium: string;
    campaign: string;
    term: string;
    content: string;
    referrerHost: string;
    referrerPath: string;
    clickId: string;
    device: string;
    browser: string;
    browserVersion: string;
    os: string;
    osVersion: string;
    screenWidth: number;
    language: string;
    timezone: string;
    country: string;
    region: string;
    city: string;
    createdAt: string;
    updatedAt: string;
}

export interface VisitorStats {
    activeWeeks: number;
    frequency: number;
    avgSessionDurationMs: number;
}

export interface JourneyEvent {
    id: number;
    /** `pageview`, `click`, `section`, ... */
    kind: string;
    name: string;
    path: string;
    title: string;
    label: string;
    section: string;
    target: string;
    goal: string;
    occurredAt: string;
    engagedMs: number;
    scrollDepth: number;
    sequence: number;
}

export interface JourneySession {
    id: string;
    sessionNumber: number;
    startedAt: string;
    durationMs: number;
    channel: string;
    source: string;
    medium: string;
    campaign: string;
    referrerHost: string;
    entryPath: string;
    device: string;
    country: string;
    city: string;
    pageviews: number;
    converted: boolean;
    events: JourneyEvent[];
}

export interface JourneyDay {
    date: string;
    sessions: JourneySession[];
}

// Page props. Deferred props are optional until loaded (deferred group in brackets).

/** analytics/Overview. */
export interface OverviewProps extends ReportPageProps {
    kpis?: Kpis; // [kpis]
    trend?: Trend; // [trend]
    channels?: DimensionRow[]; // [breakdown]
    topPages?: PageRow[]; // [breakdown], top 10
    devices?: DimensionRow[]; // [breakdown]
    newVsReturning?: NewVsReturning; // [breakdown]
}

/** analytics/Realtime: `realtime` is lazy (not deferred); poll with `usePoll(10_000, { only: ['realtime'] })`. */
export interface RealtimeProps {
    realtime: Realtime;
}

/** analytics/Acquisition. */
export interface AcquisitionProps extends ReportPageProps {
    channels?: DimensionRow[]; // [channels]
    channelTrend?: ChannelTrend; // [channels]
    sources?: SourceRow[]; // [sources]
    referrers?: DimensionRow[]; // [sources], value = referrer host
    campaigns?: CampaignRow[]; // [campaigns]
}

/** analytics/Behavior. */
export interface BehaviorProps extends ReportPageProps {
    pages?: PageRow[]; // [pages]
    entryPages?: DimensionRow[]; // [entries]
    exitPages?: DimensionRow[]; // [entries]
    interactions?: InteractionRow[]; // [interactions]
    sections?: SectionRow[]; // [interactions]
    flows?: FlowRow[]; // [flows]
}

/** analytics/Audience. */
export interface AudienceProps extends ReportPageProps {
    countries?: DimensionRow[]; // [geo], value = ISO alpha-2 or ''
    regions?: RegionRow[]; // [geo]
    cities?: CityRow[]; // [geo]
    devices?: DimensionRow[]; // [tech]
    browsers?: DimensionRow[]; // [tech]
    os?: DimensionRow[]; // [tech]
    languages?: DimensionRow[]; // [tech]
    heatmap?: Heatmap; // [heatmap]
    newVsReturning?: NewVsReturning; // [heatmap]
}

/** analytics/Conversions. */
export interface ConversionsProps extends ReportPageProps {
    goals?: GoalCard[]; // [goals]
    conversionTrend?: ConversionPoint[]; // [goals]
    funnel?: FunnelStep[]; // [funnel]
    breakdowns?: ConversionBreakdowns; // [breakdowns]
}

/** analytics/Visitors. */
export interface VisitorsProps extends ReportPageProps {
    visitors?: Paginator<VisitorRow>; // [visitors]
}

/** analytics/VisitorShow. */
export interface VisitorShowProps {
    visitor: AnalyticsVisitor;
    stats: VisitorStats;
    sessions?: AnalyticsSession[]; // [journey], newest first, max 100
    journey?: JourneyDay[]; // [journey], newest day first; sessions and events in time order
}

export interface UserRow {
    id: number;
    name: string;
    email: string;
    role: Role;
    roleLabel: string;
    createdAt: string;
    isSelf: boolean;
}

export interface RoleOption {
    value: Role;
    label: string;
    permissions: PermissionName[];
}

/** users/Index. */
export interface UsersProps {
    users: UserRow[];
    roles: RoleOption[];
}

/** analytics/Settings. */
export interface SettingsProps {
    tracking: {
        timezone: string;
        sessionTimeoutMinutes: number;
        retentionDays: number;
        cookieless: boolean;
        geoSource: 'maxmind' | 'proxy' | 'timezone';
        ownHosts: string[];
    };
    goals: { key: string; event: string; label: string; primary: boolean }[];
    funnel: { key: string; label: string; rule: string }[];
    channels: { key: ChannelKey; label: string; rule: string }[];
}
