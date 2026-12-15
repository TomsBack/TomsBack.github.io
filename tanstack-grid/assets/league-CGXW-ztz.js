var e=`.league-team {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
}
.league-crest {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 20px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: var(--tg-bg, #fff);
    background: var(--tg-accent);
}
.league-up {
    color: var(--tg-success);
    font-weight: 700;
}
.league-down {
    color: var(--tg-error);
    font-weight: 700;
}
.league-same {
    color: var(--tg-muted);
}
.league-form {
    display: inline-flex;
    gap: 3px;
}
.league-form > span {
    width: 18px;
    height: 18px;
    border-radius: 3px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 800;
    color: #fff;
}
.league-form-W {
    background: var(--tg-success);
}
.league-form-D {
    background: var(--tg-muted);
}
.league-form-L {
    background: var(--tg-error);
}
.league-zone-top td:first-child {
    box-shadow: inset 4px 0 0 var(--league-top);
}
.league-zone-bottom td:first-child {
    box-shadow: inset 4px 0 0 var(--league-bottom);
}
.league-live {
    color: var(--tg-error);
    font-weight: 700;
}
.league-score {
    font-variant-numeric: tabular-nums;
}
@keyframes league-flash-a {
    from {
        background-color: var(--league-flash);
    }
}
@keyframes league-flash-b {
    from {
        background-color: var(--league-flash);
    }
}
.league-flash-0 {
    animation: league-flash-a 900ms ease-out;
}
.league-flash-1 {
    animation: league-flash-b 900ms ease-out;
}
@keyframes league-rise-a {
    from {
        transform: translateY(60%);
        background-color: var(--league-move);
    }
}
@keyframes league-rise-b {
    from {
        transform: translateY(60%);
        background-color: var(--league-move);
    }
}
@keyframes league-fall-a {
    from {
        transform: translateY(-60%);
        background-color: var(--league-move);
    }
}
@keyframes league-fall-b {
    from {
        transform: translateY(-60%);
        background-color: var(--league-move);
    }
}
.league-move-up-0 td {
    animation: league-rise-a 600ms ease-out;
}
.league-move-up-1 td {
    animation: league-rise-b 600ms ease-out;
}
.league-move-down-0 td {
    animation: league-fall-a 600ms ease-out;
}
.league-move-down-1 td {
    animation: league-fall-b 600ms ease-out;
}
@media (prefers-reduced-motion: reduce) {
    .league-move-up-0 td,
    .league-move-up-1 td,
    .league-move-down-0 td,
    .league-move-down-1 td {
        animation: none;
    }
}
`;export{e as default};