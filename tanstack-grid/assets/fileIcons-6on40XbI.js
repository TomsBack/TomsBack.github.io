var e=`import ArticleIcon from "@mui/icons-material/Article";
import AudioFileIcon from "@mui/icons-material/AudioFile";
import CodeIcon from "@mui/icons-material/Code";
import DescriptionIcon from "@mui/icons-material/Description";
import DriveFolderUploadIcon from "@mui/icons-material/DriveFolderUpload";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import FolderZipIcon from "@mui/icons-material/FolderZip";
import ImageIcon from "@mui/icons-material/Image";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MovieIcon from "@mui/icons-material/Movie";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import TableChartIcon from "@mui/icons-material/TableChart";
import type { SvgIconProps } from "@mui/material";
import type { ComponentType, JSX } from "react";

import type { FileKind } from "./files";

type IconColor = SvgIconProps["color"];

const ICONS: Record<FileKind, [ComponentType<SvgIconProps>, IconColor]> = {
    folder: [FolderIcon, "warning"],
    image: [ImageIcon, "success"],
    video: [MovieIcon, "secondary"],
    audio: [AudioFileIcon, "info"],
    document: [DescriptionIcon, "primary"],
    spreadsheet: [TableChartIcon, "success"],
    pdf: [PictureAsPdfIcon, "error"],
    code: [CodeIcon, "secondary"],
    text: [ArticleIcon, "action"],
    archive: [FolderZipIcon, "action"],
    other: [InsertDriveFileIcon, "action"],
};

/** The ".." row's icon: a folder with an up arrow. */
export function UpIcon({ fontSize = "small" }: { fontSize?: SvgIconProps["fontSize"] }) {
    return (
        <DriveFolderUploadIcon
            className="fm-icon"
            color="warning"
            fontSize={fontSize}
            aria-hidden
        />
    );
}

/** The icon of a file kind in its color; \`open\` shows an open folder. */
export function FileIcon({
    kind,
    open = false,
    fontSize = "small",
}: {
    kind: FileKind;
    open?: boolean;
    fontSize?: SvgIconProps["fontSize"];
}): JSX.Element {
    const [Icon, color] = ICONS[kind];
    const Shown = open && kind === "folder" ? FolderOpenIcon : Icon;
    return <Shown className="fm-icon" color={color} fontSize={fontSize} aria-hidden />;
}
`;export{e as default};