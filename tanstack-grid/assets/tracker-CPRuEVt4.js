var e=`.tracker-person {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.tracker-progress {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
}

.tracker-progress > :first-child {
    flex-grow: 1;
}

.tracker-progress > :last-child {
    min-width: 36px;
    text-align: right;
}

.tracker-overdue {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--tg-error, #d32f2f);
    font-weight: 500;
}
`;export{e as default};