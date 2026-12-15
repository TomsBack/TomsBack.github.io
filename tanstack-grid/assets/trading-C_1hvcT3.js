var e=`/* Two keyframes per direction: a cell that moves the same way twice swaps class, so the flash restarts. */
@keyframes trade-up-0 {
    from {
        background-color: var(--flash-up);
    }
}
@keyframes trade-up-1 {
    from {
        background-color: var(--flash-up);
    }
}
@keyframes trade-down-0 {
    from {
        background-color: var(--flash-down);
    }
}
@keyframes trade-down-1 {
    from {
        background-color: var(--flash-down);
    }
}
.trade-up-0 {
    animation: trade-up-0 0.8s ease-out;
}
.trade-up-1 {
    animation: trade-up-1 0.8s ease-out;
}
.trade-down-0 {
    animation: trade-down-0 0.8s ease-out;
}
.trade-down-1 {
    animation: trade-down-1 0.8s ease-out;
}
`;export{e as default};