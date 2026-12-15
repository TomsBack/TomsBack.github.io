var e=`.people-name {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}
.people-name-text {
    overflow: hidden;
    text-overflow: ellipsis;
}
.people-avatar {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    font-weight: 600;
    color: #fff;
}
.people-small {
    width: 26px;
    height: 26px;
    font-size: 11px;
}
.people-large {
    width: 56px;
    height: 56px;
    font-size: 20px;
}
.people-hue-0 {
    background: #5e35b1;
}
.people-hue-1 {
    background: #00897b;
}
.people-hue-2 {
    background: #c2185b;
}
.people-hue-3 {
    background: #3949ab;
}
.people-hue-4 {
    background: #ef6c00;
}
.people-hue-5 {
    background: #6d4c41;
}
.people-dot {
    position: absolute;
    right: -1px;
    bottom: -1px;
    width: 30%;
    height: 30%;
    min-width: 8px;
    min-height: 8px;
    border-radius: 50%;
    border: 2px solid var(--tg-bg, #fff);
    box-sizing: border-box;
}
.people-online {
    background: var(--tg-success);
}
.people-away {
    background: var(--tg-warning);
}
.people-busy {
    background: var(--tg-error);
}
.people-offline {
    background: var(--tg-muted);
}
`;export{e as default};