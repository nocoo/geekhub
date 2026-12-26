import { Badge, Button, Input, LayerCard, Switch } from "@nocoo/basalt";
import { Empty } from "@nocoo/basalt/components/empty";
import {
	ArrowDown,
	ArrowUp,
	Bug,
	GripVertical,
	Pencil,
	Plus,
	Rss,
	Save as SaveIcon,
	Trash2,
} from "@nocoo/basalt/icons";
import { type DragEvent, useId, useState } from "react";
import type { Category, Feed } from "../shared/contracts";
import { moveBefore, type Save } from "./lib/panels-view-model";
import { dateLabel } from "./lib/reader";
import { SelectField } from "./SelectField";

interface Props {
	feeds: Feed[];
	categories: Category[];
	pending: boolean;
	save: Save;
	remove: (path: string, name: string, description: string) => Promise<void>;
}
const colors = { green: "绿色", blue: "蓝色", amber: "琥珀", violet: "紫色", rose: "玫红" };

function OrderControls({
	name,
	index,
	count,
	disabled,
	onMove,
	onDragStart,
	onDragEnd,
}: {
	name: string;
	index: number;
	count: number;
	disabled: boolean;
	onMove: (direction: 1 | -1) => void;
	onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
	onDragEnd?: () => void;
}) {
	return (
		<div className="order-controls">
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				className="drag-handle"
				draggable={!disabled}
				disabled={disabled}
				aria-label={`拖动排序 ${name}`}
				title="拖动排序，也可使用上下按钮"
				onDragStart={onDragStart}
				onDragEnd={onDragEnd}
			>
				<GripVertical size={15} />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				disabled={disabled || index === 0}
				aria-label={`上移 ${name}`}
				title="上移"
				onClick={() => onMove(-1)}
			>
				<ArrowUp size={14} />
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				disabled={disabled || index === count - 1}
				aria-label={`下移 ${name}`}
				title="下移"
				onClick={() => onMove(1)}
			>
				<ArrowDown size={14} />
			</Button>
		</div>
	);
}

export function Subscriptions({
	feeds,
	categories,
	pending,
	save,
	remove,
	onAdd,
	onDiagnose,
}: Props & { onAdd: () => void; onDiagnose: (feed: Feed) => void }) {
	const [search, setSearch] = useState("");
	const [editing, setEditing] = useState<string | null>(null);
	const [dragging, setDragging] = useState<string | null>(null);
	const matches = feeds.filter((feed) =>
		`${feed.title} ${feed.url}`.toLowerCase().includes(search.trim().toLowerCase()),
	);
	const groups = [
		...categories.map((category) => ({
			id: category.id,
			name: category.name,
			color: category.color,
		})),
		{ id: null, name: "未分类", color: "green" },
	];
	const orderDisabled = pending || Boolean(search.trim());
	const order = async (id: string, before: string | null, categoryId: string | null) => {
		setDragging(null);
		await save("/feeds/reorder", "POST", {
			ids: moveBefore(
				feeds.map((feed) => feed.id),
				id,
				before,
			),
			feedId: id,
			categoryId,
		});
	};
	const drop = (event: DragEvent, before: string | null, categoryId: string | null) => {
		const id = event.dataTransfer.getData("application/x-geekhub-feed") || dragging;
		if (!id || orderDisabled || !feeds.some((feed) => feed.id === id)) return;
		event.preventDefault();
		event.stopPropagation();
		void order(id, before, categoryId);
	};
	const allowFeedDrop = (event: DragEvent) => {
		if (
			!orderDisabled &&
			(dragging || event.dataTransfer.types.includes("application/x-geekhub-feed"))
		)
			event.preventDefault();
	};
	return (
		<div className="form-stack subscription-manager">
			<div className="subscription-tools">
				<Input
					aria-label="筛选订阅源"
					placeholder="按名称或地址筛选…"
					value={search}
					onChange={(event) => setSearch(event.target.value)}
				/>
				<Button size="sm" onClick={onAdd}>
					<Plus size={14} />
					添加订阅
				</Button>
			</div>
			<p className="field-hint">
				拖动手柄调整顺序，拖入其他分类即可移动。上下按钮也支持键盘和触屏操作。
				{search.trim() && " 清除筛选后可排序。"}
			</p>
			{!feeds.length && (
				<Empty
					size="sm"
					icon={<Rss aria-hidden="true" />}
					title="暂无订阅源"
					description="添加一个喜欢的网站，开始订阅。"
				/>
			)}
			{feeds.length > 0 && !matches.length && <Empty size="sm" title="没有匹配的订阅源。" />}
			{groups.map((group) => {
				const rows = matches.filter((feed) => feed.category_id === group.id);
				if (search.trim() && !rows.length) return null;
				return (
					<section
						key={group.id ?? "uncategorized"}
						className={`subscription-group ${dragging ? "accepts-drop" : ""}`}
						aria-label={`订阅分类 ${group.name}`}
						data-category-id={group.id ?? ""}
						onDragEnter={allowFeedDrop}
						onDragOver={allowFeedDrop}
						onDrop={(event) => drop(event, null, group.id)}
					>
						<div className="subscription-group-title">
							<span
								className={`category-dot ${group.color}`}
								style={{ backgroundColor: group.color.startsWith("#") ? group.color : undefined }}
							/>
							<h3>{group.name}</h3>
							<span>{rows.length}</span>
						</div>
						<ul className="manage-list">
							{rows.map((feed, index) => (
								<li
									key={feed.id}
									data-feed-id={feed.id}
									className={dragging === feed.id ? "is-dragging" : ""}
									onDrop={(event) => {
										const bounds = event.currentTarget.getBoundingClientRect();
										drop(
											event,
											event.clientY > bounds.top + bounds.height / 2
												? (rows[index + 1]?.id ?? null)
												: feed.id,
											group.id,
										);
									}}
								>
									<LayerCard padding="sm" className="manage-feed">
										<div className="manage-feed-heading">
											<OrderControls
												name={feed.title}
												index={index}
												count={rows.length}
												disabled={orderDisabled}
												onMove={(direction) =>
													void order(
														feed.id,
														rows[index + (direction === 1 ? 2 : -1)]?.id ?? null,
														group.id,
													)
												}
												onDragEnd={() => setDragging(null)}
												onDragStart={(event) => {
													event.dataTransfer.setData("application/x-geekhub-feed", feed.id);
													event.dataTransfer.effectAllowed = "move";
													setDragging(feed.id);
												}}
											/>
											<div className="subscription-identity">
												<strong>{feed.title}</strong>
												<small title={feed.url}>{feed.url}</small>
											</div>
											<Button
												variant="ghost"
												size="icon"
												aria-label={`编辑 ${feed.title}`}
												title="编辑订阅"
												aria-expanded={editing === feed.id}
												onClick={() => setEditing(editing === feed.id ? null : feed.id)}
											>
												<Pencil size={15} className="icon-info" aria-hidden="true" />
											</Button>
										</div>
										<div className="subscription-status">
											<span>
												{feed.total_count} 篇文章 · {feed.unread_count} 篇未读
											</span>
											{(!feed.is_active ||
												feed.status === "error" ||
												feed.status === "queued" ||
												feed.status === "fetching") && (
												<Badge>
													{!feed.is_active
														? "已暂停"
														: feed.status === "error"
															? "需要检查"
															: feed.status === "queued" || feed.status === "fetching"
																? "正在更新"
																: "正在更新"}
												</Badge>
											)}
											{Boolean(feed.auto_translate) && <Badge>自动翻译</Badge>}
											{Boolean(feed.auto_fetch_content) && <Badge>自动获取全文</Badge>}
											{Boolean(feed.auto_translate_content) && <Badge>全文自动翻译</Badge>}
										</div>
										{feed.last_error && <p className="inline-error">{feed.last_error}</p>}
										<div className="subscription-actions">
											<span>
												{feed.last_fetched_at
													? `${dateLabel(feed.last_fetched_at)}检查成功`
													: "尚未成功更新"}
											</span>
											<Button
												variant="ghost"
												size="icon"
												title="诊断订阅源"
												onClick={() => onDiagnose(feed)}
												aria-label={`诊断 ${feed.title}`}
											>
												<Bug size={13} className="icon-feed" aria-hidden="true" />
											</Button>
											<Button
												variant="ghost"
												size="icon"
												disabled={pending}
												aria-label={`删除 ${feed.title}`}
												title="删除订阅"
												onClick={() =>
													void remove(
														`/feeds/${feed.id}`,
														`「${feed.title}」`,
														"该订阅及其中的文章、收藏和稍后阅读记录将一并删除。此操作不可撤销。",
													)
												}
											>
												<Trash2 size={14} />
											</Button>
										</div>
										{editing === feed.id && (
											<FeedEditor
												feed={feed}
												categories={categories}
												pending={pending}
												save={save}
												onDone={() => setEditing(null)}
											/>
										)}
									</LayerCard>
								</li>
							))}
						</ul>
						{!rows.length && <p className="category-drop-hint">可以把订阅拖到这里</p>}
					</section>
				);
			})}
		</div>
	);
}

export function FeedOptions({ feed, disabled }: { feed?: Feed; disabled: boolean }) {
	const id = useId();
	const options = [
		{
			name: "translate",
			title: "自动翻译标题和简介",
			hint: "浏览列表时翻译标题和简介，已有译文直接复用。",
			checked: Boolean(feed?.auto_translate),
		},
		{
			name: "fetch-content",
			title: "自动获取全文",
			hint: "打开文章时从原网站获取完整正文，已获取的全文直接复用。",
			checked: Boolean(feed?.auto_fetch_content),
		},
		{
			name: "translate-content",
			title: "自动翻译全文",
			hint: "打开文章时翻译并显示译文；若开启自动获取全文，先获取再翻译。",
			checked: Boolean(feed?.auto_translate_content),
		},
		{
			name: "active",
			title: "参与全部刷新",
			hint: "刷新全部订阅时获取新文章；关闭后仍可单独刷新。",
			checked: feed ? Boolean(feed.is_active) : true,
		},
	];
	return (
		<fieldset className="feed-options" disabled={disabled}>
			<legend className="sr-only">订阅行为</legend>
			{options.map((option) => (
				<div className="feed-option" key={option.name}>
					<div className="feed-option-copy">
						<label htmlFor={`${id}-${option.name}`}>{option.title}</label>
						<p id={`${id}-${option.name}-hint`}>{option.hint}</p>
					</div>
					<Switch
						id={`${id}-${option.name}`}
						name={option.name}
						defaultChecked={option.checked}
						disabled={disabled}
						aria-describedby={`${id}-${option.name}-hint`}
					/>
				</div>
			))}
		</fieldset>
	);
}

export function FeedEditor({
	feed,
	categories,
	pending,
	save,
	onDone,
}: {
	feed: Feed;
	categories: Category[];
	pending: boolean;
	save: Save;
	onDone: () => void;
}) {
	return (
		<form
			className="form-stack feed-edit"
			onSubmit={(event) => {
				event.preventDefault();
				const data = new FormData(event.currentTarget);
				void save(
					`/feeds/${feed.id}`,
					"PATCH",
					{
						title: data.get("title"),
						url: data.get("url"),
						site_url: data.get("site"),
						category_id: data.get("category") === "none" ? null : data.get("category"),
						auto_translate: data.get("translate") === "on",
						auto_translate_content: data.get("translate-content") === "on",
						auto_fetch_content: data.get("fetch-content") === "on",
						is_active: data.get("active") === "on",
					},
					onDone,
				);
			}}
		>
			<label className="field-label" htmlFor={`feed-title-${feed.id}`}>
				订阅名称
				<Input
					id={`feed-title-${feed.id}`}
					name="title"
					required
					maxLength={200}
					defaultValue={feed.title}
				/>
			</label>
			<label className="field-label" htmlFor={`feed-url-${feed.id}`}>
				RSS 地址
				<Input
					id={`feed-url-${feed.id}`}
					name="url"
					required
					maxLength={2048}
					defaultValue={feed.url}
				/>
			</label>
			<p className="field-hint">
				支持 RSS、Atom 和 rsshub://。修改地址会保留文章、收藏和稍后阅读。
			</p>
			<label className="field-label" htmlFor={`feed-site-${feed.id}`}>
				主站地址
				<Input
					id={`feed-site-${feed.id}`}
					name="site"
					type="url"
					maxLength={2048}
					defaultValue={feed.site_url}
					placeholder="https://example.com"
				/>
			</label>
			<div className="form-grid">
				<label className="field-label" htmlFor={`feed-category-${feed.id}`}>
					分类
					<SelectField
						id={`feed-category-${feed.id}`}
						name="category"
						label="分类"
						defaultValue={feed.category_id ?? "none"}
						options={[
							{ value: "none", label: "未分类" },
							...categories.map((category) => ({ value: category.id, label: category.name })),
						]}
					/>
				</label>
			</div>
			<FeedOptions feed={feed} disabled={pending} />
			<div className="form-actions">
				<Button variant="ghost" type="button" onClick={onDone}>
					取消
				</Button>
				<Button type="submit" disabled={pending}>
					{pending ? "保存中…" : "保存订阅"}
				</Button>
			</div>
		</form>
	);
}

function ColorSelect({ color, label, id }: { color: string; label: string; id?: string }) {
	return (
		<SelectField
			id={id}
			name="color"
			defaultValue={color}
			label={label}
			options={[
				...Object.entries(colors).map(([value, label]) => ({ value, label })),
				...(color.startsWith("#") ? [{ value: color, label: color }] : []),
			]}
		/>
	);
}

export function Categories({ categories, feeds, pending, save, remove }: Props) {
	const ids = categories.map((category) => category.id);
	const order = (id: string, before: string | null) =>
		void save("/categories/reorder", "POST", { ids: moveBefore(ids, id, before) });
	return (
		<div className="form-stack">
			<form
				className="category-create"
				onSubmit={(event) => {
					event.preventDefault();
					const form = event.currentTarget;
					const data = new FormData(form);
					void save(
						"/categories",
						"POST",
						{ name: data.get("name"), color: data.get("color") },
						() => form.reset(),
					);
				}}
			>
				<Input
					name="name"
					aria-label="新分类名称"
					placeholder="新分类名称"
					required
					maxLength={60}
				/>
				<ColorSelect color="green" label="新分类颜色" />
				<Button type="submit" disabled={pending}>
					<Plus size={14} />
					添加分类
				</Button>
			</form>
			<p className="field-hint">分类顺序会同步到左侧导航。删除分类后，其中的订阅会移到未分类。</p>
			<ul className="manage-list">
				{categories.map((category, index) => (
					<li
						key={category.id}
						data-category-order-id={category.id}
						onDragOver={(event) => {
							if (!pending && event.dataTransfer.types.includes("application/x-geekhub-category"))
								event.preventDefault();
						}}
						onDrop={(event) => {
							const id = event.dataTransfer.getData("application/x-geekhub-category");
							if (!pending && ids.includes(id)) {
								event.preventDefault();
								const bounds = event.currentTarget.getBoundingClientRect();
								order(
									id,
									event.clientY > bounds.top + bounds.height / 2
										? (ids[index + 1] ?? null)
										: category.id,
								);
							}
						}}
					>
						<LayerCard padding="sm">
							<form
								className="category-row"
								onSubmit={(event) => {
									event.preventDefault();
									const data = new FormData(event.currentTarget);
									void save(`/categories/${category.id}`, "PATCH", {
										name: data.get("name"),
										color: data.get("color"),
										icon: data.get("icon"),
									});
								}}
							>
								<div className="category-editor-heading">
									<OrderControls
										name={`分类 ${category.name}`}
										index={index}
										count={categories.length}
										disabled={pending}
										onMove={(direction) =>
											order(category.id, ids[index + (direction === 1 ? 2 : -1)] ?? null)
										}
										onDragStart={(event) => {
											event.dataTransfer.setData("application/x-geekhub-category", category.id);
											event.dataTransfer.effectAllowed = "move";
										}}
									/>
									<Input
										name="name"
										aria-label={`分类 ${category.name}`}
										defaultValue={category.name}
										required
										maxLength={60}
									/>
									<span>
										{feeds.filter((feed) => feed.category_id === category.id).length} 个订阅
									</span>
								</div>
								<div className="category-fields">
									<label className="field-label" htmlFor={`category-icon-${category.id}`}>
										图标
										<Input
											id={`category-icon-${category.id}`}
											name="icon"
											aria-label={`分类图标 ${category.name}`}
											defaultValue={category.icon}
											placeholder="图标"
											maxLength={8}
											className="max-w-16"
										/>
									</label>
									<label className="field-label" htmlFor={`category-color-${category.id}`}>
										颜色
										<ColorSelect
											id={`category-color-${category.id}`}
											color={category.color}
											label={`分类颜色 ${category.name}`}
										/>
									</label>
									<Button
										type="submit"
										variant="ghost"
										size="icon"
										disabled={pending}
										aria-label={`保存分类 ${category.name}`}
										title="保存分类"
									>
										<SaveIcon size={14} />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon"
										aria-label={`删除分类 ${category.name}`}
										title="删除分类"
										disabled={pending}
										onClick={() =>
											void remove(
												`/categories/${category.id}`,
												`分类「${category.name}」`,
												"其中的订阅源会保留并移至未分类。",
											)
										}
									>
										<Trash2 size={14} />
									</Button>
								</div>
							</form>
						</LayerCard>
					</li>
				))}
			</ul>
		</div>
	);
}
