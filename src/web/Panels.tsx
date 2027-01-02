import {
	Badge,
	Button,
	ConfirmDialog,
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	Input,
	LayerCard,
	Switch,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	useConfirm,
} from "@nocoo/basalt";
import { Banner } from "@nocoo/basalt/components/banner";
import { Empty } from "@nocoo/basalt/components/empty";
import { Kbd } from "@nocoo/basalt/components/kbd";
import {
	ArrowUpRight,
	BookOpen,
	Bug,
	Check,
	Compass,
	Database,
	FolderOpen,
	Keyboard,
	Pencil,
	Plus,
	Rss,
	Settings2,
	Sparkles,
	Terminal,
	Trash2,
} from "@nocoo/basalt/icons";
import { AiConfigProvider, AiSettingsPanel } from "@nocoo/next-ai/react";
import { useState } from "react";
import type { Category, Feed, FetchLog, Preferences, Stats } from "../shared/contracts";
import { ActivityPanel } from "./ActivityPanel";
import { FeedDiagnostics } from "./FeedDiagnostics";
import { aiAdapter } from "./lib/api";
import {
	type Panel,
	type Save,
	useDirectoryViewModel,
	usePanelViewModel,
} from "./lib/panels-view-model";
import { sizeLabel } from "./lib/reader";
import type { SavedChange } from "./lib/reader-view-model";
import { SelectField } from "./SelectField";
import { Categories, FeedEditor, FeedOptions, Subscriptions } from "./Subscriptions";

interface Props {
	settingsTab?: string;
	panel: Panel;
	onClose: () => void;
	feeds: Feed[];
	categories: Category[];
	preferences: Preferences;
	stats?: Stats;
	logs: FetchLog[];
	logsUpdatedAt: number;
	logsError?: string;
	logsLoading: boolean;
	onRetryLogs: () => void;
	local: boolean;
	onChanged: (change: SavedChange) => Promise<void>;
	selectedFeed?: Feed;
	onDiagnose: (feed: Feed) => void;
	onNotice: (message: string) => void;
}

const titles = {
	add: ["添加订阅", "让值得关注的声音，出现在你的阅读空间。"],
	discover: ["发现好内容", "独立的声音、深入的思考，以及下一次灵感。"],
	settings: ["设置", "整理订阅与分类，调整阅读和 AI 偏好。"],
	diagnose: ["订阅源诊断", "检查内容是否仍在更新，找到更合适的订阅地址。"],
	"edit-feed": ["编辑订阅", "调整订阅信息，保存后生效。"],
	"delete-feed": ["删除订阅", ""],
	logs: ["活动中心", "订阅与 AI 活动 · 最近 500 条内存记录，服务重启后清空。"],
};

export function Panels(props: Props) {
	const { pending, save } = usePanelViewModel(props.onChanged, props.onNotice);
	const { confirm, dialogProps } = useConfirm();
	const remove = async (path: string, name: string, description: string) => {
		if (
			await confirm({
				title: `删除${name}？`,
				description,
				confirmLabel: "确认删除",
				cancelLabel: "保留",
				variant: "destructive",
			})
		)
			if (await save(path, "DELETE")) {
				if (props.panel === "diagnose") props.onClose();
			}
	};
	const PanelIcon = props.panel
		? {
				add: Rss,
				discover: Compass,
				settings: Settings2,
				diagnose: Bug,
				logs: Terminal,
				"edit-feed": Pencil,
				"delete-feed": Trash2,
			}[props.panel]
		: Settings2;
	const title = props.panel ? titles[props.panel] : ["", ""];
	return (
		<>
			<Dialog
				open={Boolean(props.panel) && props.panel !== "delete-feed"}
				onOpenChange={(open) => {
					if (!open) props.onClose();
				}}
			>
				<DialogContent
					key={props.panel}
					size={props.panel === "add" || props.panel === "edit-feed" ? "lg" : "xl"}
					closeLabel="关闭窗口"
					className={`app-dialog${props.panel === "settings" ? " settings-dialog" : props.panel === "logs" ? " activity-dialog" : ""}`}
				>
					<DialogHeader>
						<DialogTitle className="panel-title">
							<PanelIcon
								size={20}
								className={
									props.panel === "discover"
										? "icon-discover"
										: props.panel === "add" || props.panel === "diagnose"
											? "icon-feed"
											: "icon-info"
								}
								aria-hidden="true"
							/>
							{title[0]}
						</DialogTitle>
						<DialogDescription>{title[1]}</DialogDescription>
					</DialogHeader>
					{props.panel === "add" && (
						<AddFeed
							categories={props.categories}
							pending={pending}
							save={save}
							onClose={props.onClose}
						/>
					)}
					{props.panel === "edit-feed" && props.selectedFeed && (
						<FeedEditor
							key={props.selectedFeed.id}
							feed={props.selectedFeed}
							categories={props.categories}
							pending={pending}
							save={save}
							onDone={props.onClose}
						/>
					)}
					{props.panel === "discover" && (
						<Discover feeds={props.feeds} pending={pending} save={save} />
					)}
					{props.panel === "settings" && (
						<Settings
							initialTab={props.settingsTab}
							feeds={props.feeds}
							categories={props.categories}
							remove={remove}
							onDiagnose={props.onDiagnose}
							preferences={props.preferences}
							stats={props.stats}
							local={props.local}
							pending={pending}
							save={save}
							onRefresh={() =>
								props.onChanged({ path: "/ai/settings", method: "PATCH", result: null })
							}
							onNotice={props.onNotice}
							confirm={confirm}
						/>
					)}
					{props.panel === "logs" && (
						<ActivityPanel
							updatedAt={props.logsUpdatedAt}
							error={props.logsError}
							loading={props.logsLoading}
							onRetry={props.onRetryLogs}
							onDiagnose={props.onDiagnose}
							logs={props.logs}
							feeds={props.feeds}
							onClear={() =>
								void remove("/logs", "活动日志", "清除内存中的活动记录，正在进行的任务会继续运行。")
							}
						/>
					)}
					{props.panel === "diagnose" && props.selectedFeed && (
						<FeedDiagnostics
							key={props.selectedFeed.id}
							feed={props.selectedFeed}
							pending={pending}
							save={save}
							remove={remove}
							onDone={props.onClose}
						/>
					)}
				</DialogContent>
			</Dialog>
			<ConfirmDialog {...dialogProps} />
			<ConfirmDialog
				open={props.panel === "delete-feed"}
				onOpenChange={(open) => {
					if (!open) props.onClose();
				}}
				title={`删除「${props.selectedFeed?.title ?? "订阅源"}」？`}
				description="该订阅及其中的文章、收藏和稍后阅读记录将一并删除。此操作不可撤销。"
				confirmLabel="确认删除"
				cancelLabel="保留"
				variant="destructive"
				loading={pending}
				onConfirm={async () => {
					if (props.selectedFeed)
						await save(`/feeds/${props.selectedFeed.id}`, "DELETE", undefined, props.onClose);
				}}
			/>
		</>
	);
}

function AddFeed({
	categories,
	pending,
	save,
	onClose,
}: {
	categories: Category[];
	pending: boolean;
	save: Save;
	onClose: () => void;
}) {
	return (
		<form
			className="form-stack"
			onSubmit={(event) => {
				event.preventDefault();
				const data = new FormData(event.currentTarget);
				void save(
					"/feeds",
					"POST",
					{
						url: data.get("url"),
						title: data.get("title") || undefined,
						category_id: data.get("category") === "none" ? null : data.get("category"),
						auto_translate_content: data.get("translate-content") === "on",
						auto_fetch_content: data.get("fetch-content") === "on",
						auto_translate: data.get("translate") === "on",
						is_active: data.get("active") === "on",
					},
					onClose,
				);
			}}
		>
			<label className="field-label" htmlFor="add-feed-url">
				订阅地址
				<Input
					id="add-feed-url"
					autoFocus
					name="url"
					type="text"
					required
					maxLength={2048}
					placeholder="https://example.com/feed.xml"
				/>
			</label>
			<p className="field-hint">支持 RSS、Atom 和 rsshub:// 路由。</p>
			<label className="field-label" htmlFor="add-feed-title">
				名称 <span>可选</span>
				<Input id="add-feed-title" name="title" maxLength={200} placeholder="为这个订阅取个名字" />
			</label>
			<label className="field-label" htmlFor="add-feed-category">
				分类
				<SelectField
					id="add-feed-category"
					name="category"
					label="分类"
					defaultValue="none"
					options={[
						{ value: "none", label: "未分类" },
						...categories.map((category) => ({ value: category.id, label: category.name })),
					]}
				/>
			</label>
			<FeedOptions disabled={pending} />
			<div className="form-actions">
				<Button variant="ghost" type="button" onClick={onClose}>
					取消
				</Button>
				<Button type="submit" disabled={pending}>
					<Plus size={15} />
					{pending ? "添加中…" : "添加订阅"}
				</Button>
			</div>
		</form>
	);
}

function Discover({ feeds, pending, save }: { feeds: Feed[]; pending: boolean; save: Save }) {
	const [search, setSearch] = useState("");
	const [visible, setVisible] = useState(36);
	const { directory, matches } = useDirectoryViewModel(search);
	return (
		<div className="form-stack">
			<div className="discovery-intro">
				<Compass size={32} className="icon-discover" aria-hidden="true" />
				<div>
					<h3>订阅你关心的世界。</h3>
					<p>没有推荐算法，只有你自己选择的好内容。</p>
				</div>
			</div>
			<Input
				aria-label="搜索发现内容"
				placeholder="寻找网站、主题或作者…"
				value={search}
				onChange={(event) => {
					setSearch(event.target.value);
					setVisible(36);
				}}
			/>
			{directory.isError && <p role="alert">{directory.error.message}</p>}
			{directory.isPending && <p role="status">正在加载发现列表…</p>}
			{directory.data && (
				<p className="muted">{matches.length.toLocaleString()} 个精选博客 · 按评分排列</p>
			)}
			<div className="discovery-grid">
				{matches.slice(0, visible).map((item) => {
					const subscribed = Boolean(item.url) && feeds.some((feed) => feed.url === item.url);
					return (
						<LayerCard key={item.id} className="discovery-card">
							<div>
								<span className="source-icon">{item.title.slice(0, 1)}</span>
								<Badge>{item.category}</Badge>
								{item.score.overall !== undefined && <Badge>评分 {item.score.overall}</Badge>}
							</div>
							<h3>{item.title}</h3>
							<p>{item.description}</p>
							<footer>
								<a href={item.site_url} target="_blank" rel="noopener noreferrer">
									访问网站 <ArrowUpRight size={13} />
								</a>
								<Button
									size="sm"
									variant={subscribed ? "ghost" : "outline"}
									disabled={!item.url || subscribed || pending}
									onClick={() => void save("/feeds", "POST", { title: item.title, url: item.url })}
								>
									{subscribed ? <Check size={13} /> : <Plus size={13} />}
									{!item.url ? "暂无可用 RSS" : subscribed ? "已订阅" : "订阅"}
								</Button>
							</footer>
						</LayerCard>
					);
				})}
			</div>
			{matches.length > visible && (
				<Button variant="outline" onClick={() => setVisible((count) => count + 36)}>
					加载更多（已显示 {visible} / {matches.length}）
				</Button>
			)}
			{directory.data && !matches.length && <Empty size="sm" title="没有找到匹配的订阅源。" />}
		</div>
	);
}

function Settings({
	initialTab = "feeds",
	feeds,
	categories,
	remove,
	onDiagnose,
	preferences,
	stats,
	local,
	pending,
	save,
	onRefresh,
	onNotice,
	confirm,
}: {
	initialTab?: string;
	feeds: Feed[];
	categories: Category[];
	remove: (path: string, name: string, description: string) => Promise<void>;
	onDiagnose: (feed: Feed) => void;
	preferences: Preferences;
	stats?: Stats;
	local: boolean;
	pending: boolean;
	save: Save;
	onRefresh: () => Promise<void>;
	onNotice: (message: string) => void;
	confirm: ReturnType<typeof useConfirm>["confirm"];
}) {
	const [adding, setAdding] = useState(false);
	return (
		<Tabs defaultValue={initialTab} orientation="vertical" className="settings-tabs">
			<TabsList className="settings-nav" showIndicator={false} aria-label="设置范围">
				<TabsTrigger value="feeds">
					<Rss size={14} className="icon-feed" aria-hidden="true" />
					订阅源{" "}
					<span className="settings-nav-count">
						<Badge>{feeds.length}</Badge>
					</span>
				</TabsTrigger>
				<TabsTrigger value="categories">
					<FolderOpen size={14} className="icon-save" aria-hidden="true" />
					分类{" "}
					<span className="settings-nav-count">
						<Badge>{categories.length}</Badge>
					</span>
				</TabsTrigger>
				<TabsTrigger value="reading">
					<BookOpen size={14} className="icon-reading" aria-hidden="true" />
					阅读
				</TabsTrigger>
				<TabsTrigger value="ai">
					<Sparkles size={14} className="icon-ai" aria-hidden="true" />
					AI 助手
				</TabsTrigger>
				<TabsTrigger value="data">
					<Database size={14} className="icon-info" aria-hidden="true" />
					数据管理
				</TabsTrigger>
			</TabsList>
			<div className="settings-content">
				<TabsContent value="feeds">
					<div className="settings-section-heading">
						<h3>订阅源</h3>
						<p>管理订阅、分类归属与自动翻译。</p>
					</div>
					{adding ? (
						<AddFeed
							categories={categories}
							pending={pending}
							save={save}
							onClose={() => setAdding(false)}
						/>
					) : (
						<Subscriptions
							feeds={feeds}
							categories={categories}
							pending={pending}
							save={save}
							remove={remove}
							onAdd={() => setAdding(true)}
							onDiagnose={onDiagnose}
						/>
					)}
				</TabsContent>
				<TabsContent value="categories">
					<div className="settings-section-heading">
						<h3>分类</h3>
						<p>整理订阅，让内容各归其位。</p>
					</div>
					<Categories
						feeds={feeds}
						categories={categories}
						pending={pending}
						save={save}
						remove={remove}
					/>
				</TabsContent>
				<TabsContent value="reading">
					<div className="settings-section-heading">
						<h3>阅读偏好</h3>
						<p>调整字体、主题与阅读方式。</p>
					</div>
					<form
						className="form-stack"
						onSubmit={(event) => {
							event.preventDefault();
							const data = new FormData(event.currentTarget);
							void save(
								"/settings",
								"PATCH",
								{
									theme: data.get("theme"),
									fontSize: Number(data.get("fontSize")),
									fontFamily: data.get("fontFamily"),
									showImages: data.get("showImages") === "on",
									rsshubUrl: data.get("rsshubUrl"),
								},
								() => onNotice("阅读偏好已保存"),
							);
						}}
					>
						<div className="form-grid">
							<label className="field-label" htmlFor="settings-theme">
								主题
								<SelectField
									id="settings-theme"
									name="theme"
									label="主题"
									defaultValue={preferences.theme}
									options={[
										{ value: "dark", label: "深色" },
										{ value: "light", label: "浅色" },
										{ value: "system", label: "跟随系统" },
									]}
								/>
							</label>
							<label className="field-label" htmlFor="settings-font-family">
								正文字体
								<SelectField
									id="settings-font-family"
									name="fontFamily"
									defaultValue={preferences.fontFamily}
									label="正文字体"
									options={[
										{ value: "serif", label: "仓耳今楷 · 适合长文" },
										{ value: "sans", label: "无衬线 · 清晰简洁" },
									]}
								/>
							</label>
						</div>
						<label className="field-label" htmlFor="settings-font-size">
							文字大小
							<SelectField
								id="settings-font-size"
								name="fontSize"
								defaultValue={String(preferences.fontSize)}
								label="文字大小"
								options={[14, 16, 18, 20, 22, 24].map((size) => ({
									value: String(size),
									label: `${size} px`,
								}))}
							/>
						</label>
						<label className="checkbox-label" htmlFor="settings-show-images">
							<Switch
								id="settings-show-images"
								name="showImages"
								defaultChecked={preferences.showImages}
								aria-label="显示文章中的图片"
							/>
							显示文章中的图片
						</label>
						<label className="field-label" htmlFor="settings-rsshub">
							RSSHub 实例
							<Input
								id="settings-rsshub"
								name="rsshubUrl"
								type="url"
								defaultValue={preferences.rsshubUrl}
								required
							/>
						</label>
						<p className="field-hint">rsshub:// 路由将通过此实例转换为订阅地址。</p>
						<div className="form-actions">
							<Button type="submit" disabled={pending}>
								保存阅读偏好
							</Button>
						</div>
					</form>
					<div className="shortcut-guide">
						<h3>
							<Keyboard size={15} className="icon-later" aria-hidden="true" />
							键盘快捷键
						</h3>
						<dl>
							{[
								["J / K", "下一篇 / 上一篇"],
								["↑ / ↓", "在列表中切换文章"],
								["/", "搜索文章"],
								["Esc", "返回列表或关闭窗口"],
								["M", "切换已读"],
								["S", "收藏 / 取消收藏"],
								["L", "稍后阅读"],
								["O", "打开原文"],
								["R", "刷新订阅"],
							].map(([key, label]) => (
								<div key={key}>
									<dt>
										<Kbd>{key}</Kbd>
									</dt>
									<dd>{label}</dd>
								</div>
							))}
						</dl>
						<p className="field-hint">
							输入文字和打开弹窗时，阅读快捷键暂停；正文中的方向键保留滚动。
						</p>
					</div>
				</TabsContent>
				<TabsContent value="ai">
					<div className="settings-section-heading">
						<h3>AI 助手</h3>
						<p>配置摘要与翻译使用的服务商和模型。</p>
					</div>
					<div className="form-stack">
						{local && (
							<Banner
								tone="info"
								size="sm"
								icon={<Sparkles size={16} aria-hidden="true" />}
								description="本地使用真实 AI 服务。请填写服务商密钥，测试连接并保存后使用。"
							/>
						)}
						<AiConfigProvider adapter={aiAdapter}>
							<AiSettingsPanel
								className="next-ai-panel"
								onSaveSuccess={() => {
									void onRefresh();
									onNotice("AI 设置已保存");
								}}
								onTestError={onNotice}
							/>
						</AiConfigProvider>
						<p className="field-hint">
							密钥加密保存。切换服务商或自定义地址后，需要重新填写密钥。仅在你使用 AI
							或启用自动翻译时发送文章内容。
						</p>
						<Button
							variant="outline"
							size="sm"
							disabled={pending}
							onClick={() =>
								void save("/ai/settings", "PATCH", { apiKey: "" }, () => onNotice("AI 密钥已移除"))
							}
						>
							移除已保存的密钥
						</Button>
					</div>
				</TabsContent>
				<TabsContent value="data">
					<div className="settings-section-heading">
						<h3>数据管理</h3>
						<p>查看存储用量，清理过期文章。</p>
					</div>
					<div className="form-stack">
						<div className="stats-grid">
							{[
								{ label: "订阅源", value: stats?.feeds },
								{ label: "已保存文章", value: stats?.articles },
								{ label: "收藏文章", value: stats?.starred },
								{ label: "正文数据", value: sizeLabel(stats?.bytes ?? 0) },
							].map((item) => (
								<LayerCard key={item.label} padding="sm">
									<span>{item.label}</span>
									<strong>{item.value ?? "—"}</strong>
								</LayerCard>
							))}
						</div>
						<form
							className="form-stack cleanup-form"
							onSubmit={async (event) => {
								event.preventDefault();
								const data = new FormData(event.currentTarget);
								const days = Number(data.get("days"));
								if (
									await confirm({
										title: "清理已读文章？",
										description: `删除 ${days} 天前的已读文章，保留收藏和稍后阅读。此操作不可撤销。`,
										confirmLabel: "清理文章",
										cancelLabel: "取消",
										variant: "destructive",
									})
								)
									await save("/cleanup", "POST", { days, onlyRead: true }, () =>
										onNotice("文章清理完成"),
									);
							}}
						>
							<h3>整理旧文章</h3>
							<p className="field-hint">清理较早的已读内容，收藏和稍后阅读会保留。</p>
							<label className="field-label" htmlFor="cleanup-days">
								保留最近
								<SelectField
									id="cleanup-days"
									name="days"
									defaultValue="30"
									label="保留最近"
									options={[
										{ value: "7", label: "7 天" },
										{ value: "30", label: "30 天" },
										{ value: "90", label: "90 天" },
										{ value: "365", label: "一年" },
									]}
								/>
							</label>
							<div className="form-actions">
								<Button type="submit" variant="outline" disabled={pending}>
									<Trash2 size={14} />
									清理已读文章
								</Button>
							</div>
						</form>
					</div>
				</TabsContent>
			</div>
		</Tabs>
	);
}
