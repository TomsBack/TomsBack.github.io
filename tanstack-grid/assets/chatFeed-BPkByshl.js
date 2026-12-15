var e=`.chat-feed {
    position: relative;
}

.chat-feed td[data-col-id] {
    vertical-align: top;
}

.chat-text {
    display: block;
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.45;
}

.chat-time {
    color: var(--tg-muted);
    font-variant-numeric: tabular-nums;
}

.chat-author {
    font-weight: 600;
}

.chat-author.mine {
    color: var(--tg-accent);
}

.chat-day,
.chat-unread {
    display: block;
    text-align: center;
    font-size: 0.8125rem;
    font-weight: 600;
}

.chat-day {
    color: var(--tg-muted);
}

.chat-unread {
    color: var(--tg-error);
    border-top: 1px solid var(--tg-error);
    line-height: 1.6;
}

.chat-picture,
.chat-picture-wait {
    display: block;
    margin-top: 6px;
    border-radius: 6px;
}

.chat-picture-wait {
    width: 160px;
    padding: 2px 8px;
    font-size: 0.75rem;
    color: var(--tg-muted);
    background: var(--tg-skeleton);
}

.chat-new {
    position: absolute;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 5;
}
`;export{e as default};