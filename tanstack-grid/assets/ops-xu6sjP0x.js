var e=`/* Colors come from the MUI theme as --ops-* variables on the module root. */
.ops-hot {
    color: var(--ops-error);
    font-weight: 600;
}

.ops-critical {
    font-weight: 700;
    box-shadow: inset 0 0 0 1px var(--ops-error);
}

.ops-now {
    box-shadow:
        inset 2px 0 0 var(--ops-primary),
        inset -2px 0 0 var(--ops-primary);
}

.ops-today {
    box-shadow: inset 2px 0 0 var(--ops-primary);
}

.ops-weekend {
    background-color: var(--ops-weekend);
}

.ops-timeline tbody td:has(.ops-bar) {
    position: relative;
}
`;export{e as default};