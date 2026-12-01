import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

const ScrollToTop = ({ scrollRef }) => {
    const { pathname } = useLocation();

    useLayoutEffect(() => {
        const behavior = "instant";

        if (scrollRef) {
            scrollRef.current?.scrollTo({ top: 0, left: 0, behavior });
            return;
        }

        window.scrollTo({ top: 0, left: 0, behavior });
    }, [pathname, scrollRef]);

    return null;
};

export default ScrollToTop;
