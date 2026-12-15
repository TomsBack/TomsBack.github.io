var e=`.pc-picture {
    display: block;
    border-radius: 4px;
    object-fit: cover;
}

.pc-picture-loading {
    background-color: var(--tg-skeleton);
    animation: pc-pulse 1.2s ease-in-out infinite;
}

@keyframes pc-pulse {
    50% {
        opacity: 0.5;
    }
}

.pc-product {
    min-width: 0;
    white-space: normal;
    line-height: 20px;
}

.pc-name {
    font-weight: 500;
}

.pc-meta {
    color: var(--tg-muted);
    font-size: 0.8125rem;
}

.pc-product-compact .pc-name,
.pc-product-compact .pc-meta {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
}

.pc-product-compact .pc-meta {
    display: none;
}

/* Compact rows: a line of description, two in the taller rows the data asks for. */
.pc-product-compact .pc-description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    color: var(--tg-muted);
    font-size: 0.8125rem;
}

.pc-stock {
    padding: 1px 8px;
    border-radius: 10px;
    font-size: 0.75rem;
}

.pc-stock-out {
    background-color: color-mix(in srgb, var(--tg-error) 18%, transparent);
}

.pc-stock-low {
    background-color: color-mix(in srgb, var(--tg-warning) 20%, transparent);
}
`;export{e as default};