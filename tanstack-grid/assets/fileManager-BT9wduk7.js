var e=`.fm-name {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
    vertical-align: middle;
}

.fm-name-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.fm-icon {
    flex: none;
}

/* Read by screen readers only. */
.fm-sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
}

.fm-row-folder .fm-name-text {
    font-weight: 500;
}

.fm-row-hidden .fm-name-text,
.fm-muted,
.fm-star-off {
    color: var(--tg-muted);
}

.fm-row-cut > td,
.fm-tile.fm-row-cut {
    opacity: 0.5;
}

.fm-tags {
    display: inline-flex;
    gap: 4px;
    overflow: hidden;
}

.fm-tag {
    padding: 0 6px;
    border-radius: 8px;
    color: #fff;
    font-size: 11px;
    line-height: 18px;
    white-space: nowrap;
}

.fm-path {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 40px;
    padding: 0 8px;
    border: 1px solid var(--fm-border);
    border-radius: 4px;
    cursor: text;
}

.fm-crumb-drop {
    outline: 2px solid var(--fm-accent);
    outline-offset: 2px;
    border-radius: 2px;
}

.fm-status {
    display: block;
    padding: 4px 8px;
}

.fm-splitter {
    cursor: col-resize;
    border-radius: 3px;
    touch-action: none;
}

.fm-splitter:hover {
    background-color: color-mix(in srgb, var(--fm-accent) 30%, transparent);
}

.fm-icons {
    border: 1px solid var(--fm-border);
    border-radius: 4px;
    outline: none;
}

.fm-icons:focus-visible {
    outline: 2px solid var(--fm-accent);
    outline-offset: -2px;
}

.fm-tile {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
    padding: 6px;
    border-radius: 6px;
    cursor: default;
    user-select: none;
}

.fm-tile:hover {
    background-color: color-mix(in srgb, var(--fm-accent) 8%, transparent);
}

.fm-tile-selected,
.fm-tile-selected:hover {
    background-color: color-mix(in srgb, var(--fm-accent) 18%, transparent);
}

.fm-icons:focus .fm-tile-focus {
    outline: 1px dashed var(--fm-accent);
}

.fm-tile-thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 72px;
    height: 54px;
    overflow: hidden;
}

.fm-tile-thumb svg,
.fm-tile-thumb img {
    max-width: 72px;
    max-height: 54px;
}

.fm-tile-name {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-align: center;
    word-break: break-word;
}
`;export{e as default};