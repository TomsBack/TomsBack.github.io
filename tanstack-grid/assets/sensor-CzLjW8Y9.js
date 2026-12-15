var e=`.sd-warn {
    background-color: color-mix(in srgb, var(--tg-warning) 22%, transparent);
}

.sd-alarm {
    background-color: color-mix(in srgb, var(--tg-error) 26%, transparent);
}

.sd-spark {
    display: flex;
    align-items: center;
    gap: 4px;
    width: 100%;
    height: 100%;
    padding: 0 2px;
    color: var(--tg-accent);
}

.sd-spark.sd-warn,
.sd-spark.sd-alarm {
    color: var(--tg-text);
}

.sd-spark-value {
    flex: 1 1 auto;
    min-width: 0;
    text-align: end;
    font-variant-numeric: tabular-nums;
    font-size: 0.75rem;
    color: var(--tg-text);
}
`;export{e as default};