var e=`/* Colors come from the theme through --flash-up and --flash-down on the demo root. */
@keyframes demo-flash-up {
    from {
        background-color: var(--flash-up);
    }
}
@keyframes demo-flash-down {
    from {
        background-color: var(--flash-down);
    }
}
.demo-flash-up,
.demo-flash-down {
    display: inline-block;
    padding: 0 4px;
    border-radius: 4px;
}
.demo-flash-up {
    animation: demo-flash-up 0.8s ease-out;
}
.demo-flash-down {
    animation: demo-flash-down 0.8s ease-out;
}
.demo-up {
    color: var(--move-up);
}
.demo-down {
    color: var(--move-down);
}
`;export{e as default};