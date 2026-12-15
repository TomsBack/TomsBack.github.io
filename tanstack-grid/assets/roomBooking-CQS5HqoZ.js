var e=`.rb-details {
    padding: 8px 12px;
    margin-bottom: 12px;
    min-height: 44px;
    display: flex;
    align-items: center;
}

.rb-room {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    min-width: 0;
}

.rb-floor {
    font-size: 0.75rem;
    color: var(--tg-muted);
}

/* Free slots invite a press. */
td[data-col-id^="t"]:not([data-tg-covered]) {
    cursor: cell;
}

/* Slot cells hold bookings edge to edge. */
td.rb-slot {
    padding: 3px 2px !important;
}

.rb-booking {
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: 100%;
    box-sizing: border-box;
    padding: 0 6px;
    border-radius: 6px;
    border-inline-start: 3px solid var(--tg-accent);
    background: color-mix(in srgb, var(--tg-accent) 16%, var(--tg-bg));
    color: var(--tg-text);
    line-height: 1.15;
    overflow: hidden;
    cursor: grab;
    user-select: none;
}

.rb-weekly {
    border-inline-start-color: var(--tg-success);
    background: color-mix(in srgb, var(--tg-success) 16%, var(--tg-bg));
}

.rb-selected {
    outline: 2px solid var(--tg-accent);
    outline-offset: -2px;
}

/* Free, but you are booked elsewhere then. */
td.rb-busy {
    background: repeating-linear-gradient(
        -45deg,
        color-mix(in srgb, var(--tg-muted) 14%, transparent) 0 4px,
        transparent 4px 8px
    );
}

.rb-ghost {
    border: 1px dashed var(--tg-accent);
    background: color-mix(in srgb, var(--tg-accent) 8%, transparent);
}

.rb-title {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.8125rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.rb-time {
    font-size: 0.75rem;
    color: var(--tg-muted);
    white-space: nowrap;
}

.rb-repeat {
    font-size: 14px !important;
    color: var(--tg-success);
}

td.rb-clash {
    background: color-mix(in srgb, var(--tg-error) 22%, var(--tg-bg)) !important;
}
`;export{e as default};