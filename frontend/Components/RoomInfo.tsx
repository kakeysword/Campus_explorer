import './RoomInfo.css'
import ClearIcon from '@mui/icons-material/Clear';
import TableBarIcon from '@mui/icons-material/TableBar';
import ApartmentIcon from '@mui/icons-material/Apartment';
import EventSeatIcon from '@mui/icons-material/EventSeat';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import Tooltip from '@mui/material/Tooltip';

export default function RoomInfo({name, address, seats, type, furniture, roomName, onRemove, removing}: {
    name: string|number;
    address: string|number;
    seats: string|number;
    type: string|number;
    furniture: string|number;
    roomName: string|number;
    onRemove: (id: string) => void;
    removing: boolean;
}){
    return (<>
        <div className={`buildingInfo ${removing ? "fadeOut" : "fadeIn"}`}>
            <div className="buildingInfoTitle">
                <p className="buildingInfoName">{(roomName as string).split("_")[0]} {(roomName as string).split("_")[1]}</p>
                <p className="buildingInfoAddress">{address}</p>
                <ClearIcon onClick={()=>onRemove(roomName as string)} className="removeButton"/>
            </div>
            <div className="buildingInfoBody">
                <div className="buildingInfoBodyLine">
                    <Tooltip title="Building Name" arrow
                             slotProps={{
                                 popper: {
                                     modifiers: [
                                         {
                                             name: 'offset',
                                             options: {
                                                 offset: [0, -14],
                                             },
                                         },
                                     ],
                                 },
                             }}
                             placement="top"
                    >
                        <ApartmentIcon sx={{color:"#5e9bff"}}></ApartmentIcon>
                    </Tooltip>
                    <p className="buildingInfoBodyLineText">{name}</p>
                </div>
                <div className="buildingInfoBodyLine">
                    <Tooltip title="Number of Seats" arrow
                             slotProps={{
                                 popper: {
                                     modifiers: [
                                         {
                                             name: 'offset',
                                             options: {
                                                 offset: [0, -14],
                                             },
                                         },
                                     ],
                                 },
                             }}
                             placement="top"
                    >
                        <EventSeatIcon sx={{color:"#5e9bff"}}></EventSeatIcon>
                    </Tooltip>
                    <p className="buildingInfoBodyLineText">{seats}</p>
                </div>
                <div className="buildingInfoBodyLine">
                    <Tooltip title="Type of Room" arrow
                             slotProps={{
                                 popper: {
                                     modifiers: [
                                         {
                                             name: 'offset',
                                             options: {
                                                 offset: [0, -14],
                                             },
                                         },
                                     ],
                                 },
                             }}
                             placement="top"
                    >
                        <MeetingRoomIcon sx={{color:"#5e9bff"}}></MeetingRoomIcon>
                    </Tooltip>
                    <p className="buildingInfoBodyLineText">{type}</p>
                </div>
                <div className="buildingInfoBodyLine">
                    <Tooltip title="Type of Furniture" arrow
                             slotProps={{
                                 popper: {
                                     modifiers: [
                                         {
                                             name: 'offset',
                                             options: {
                                                 offset: [0, -14],
                                             },
                                         },
                                     ],
                                 },
                             }}
                             placement="top"
                    >
                        <TableBarIcon sx={{color:"#5e9bff"}}></TableBarIcon>
                    </Tooltip>
                    <p className="buildingInfoBodyLineText">{furniture}</p>
                </div>
            </div>
        </div>
    </>)
}