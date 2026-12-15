var e=`/* Cells of the Atlas grids: links into other modules and small action buttons. */
.atlas-link {
    color: var(--tg-accent, #2e5aac);
    text-decoration: none;
}
.atlas-link:hover {
    text-decoration: underline;
}

.atlas-cell-actions {
    display: inline-flex;
    gap: 2px;
}
.atlas-cell-actions button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;
}
.atlas-cell-actions button:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
}
.atlas-cell-actions button:disabled {
    opacity: 0.35;
    cursor: default;
}

.atlas-row-done td {
    opacity: 0.55;
}
`;export{e as default};