var e=`/* Timeline cells hold bars edge to edge. */
td.gantt-tl {
    padding: 0 !important;
    overflow: hidden;
}

td.gantt-weekend {
    background-color: color-mix(in srgb, var(--tg-text) 4%, transparent);
}

td.gantt-today-col {
    background-color: color-mix(in srgb, var(--tg-error) 6%, transparent);
}

.tg-head-cell.gantt-head {
    padding-inline: 0 !important;
    text-align: center;
    font-size: 0.75rem;
}

.tg-head-cell.gantt-head .tg-head-label {
    justify-content: center;
}

.gantt-bar {
    position: relative;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    height: 20px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--tg-accent) 35%, var(--tg-bg));
    overflow: hidden;
    cursor: grab;
    user-select: none;
}

.gantt-dragging,
.gantt-dragging * {
    cursor: grabbing !important;
}

.gantt-progress {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    background: var(--tg-accent);
    opacity: 0.75;
}

.gantt-label {
    position: relative;
    padding-inline: 6px;
    font-size: 0.75rem;
    color: var(--tg-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.gantt-phase,
.gantt-project {
    height: 10px;
    border-radius: 2px;
    cursor: default;
    background: color-mix(in srgb, var(--tg-text) 55%, var(--tg-bg));
}

.gantt-project {
    background: color-mix(in srgb, var(--tg-text) 75%, var(--tg-bg));
}

.gantt-phase .gantt-progress,
.gantt-project .gantt-progress {
    background: var(--tg-success);
}

.gantt-edge {
    position: absolute;
    inset-block: 0;
    width: 6px;
    cursor: ew-resize;
}

.gantt-edge-start {
    inset-inline-start: 0;
}

.gantt-edge-end {
    inset-inline-end: 0;
}

.gantt-milestone {
    width: 14px;
    background: none;
    overflow: visible;
}

.gantt-diamond {
    width: 10px;
    height: 10px;
    margin-inline-start: 2px;
    transform: rotate(45deg);
    background: var(--tg-warning);
}

.gantt-links {
    position: absolute;
    inset: 0;
    overflow: visible;
}

.gantt-link {
    fill: none;
    stroke: var(--tg-muted);
    stroke-width: 1.25;
}

.gantt-late {
    stroke: var(--tg-error);
}

.gantt-head-mark {
    fill: var(--tg-muted);
}

.gantt-head-late {
    fill: var(--tg-error);
}

.gantt-today {
    position: absolute;
    top: 0;
    left: 0;
    width: 2px;
    margin-inline-start: -1px;
    background: var(--tg-error);
}
`;export{e as default};