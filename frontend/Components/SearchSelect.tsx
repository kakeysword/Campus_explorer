import * as React from 'react';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import CircularProgress from '@mui/material/CircularProgress';
import {useEffect, useState} from "react";
import type {InsightResult} from "../../src/controller/IInsightFacade.ts";
import {server} from "../MainPage.tsx";
import './SearchSelect.css';

interface Room {
    name: string;
    number: string;
}

function sleep(duration: number): Promise<void> {
    return new Promise<void>((resolve) => {
        setTimeout(() => {
            resolve();
        }, duration);
    });
}

export default function SearchSelect({addRoom}:{addRoom:(id:string) => void}) {
    const [open, setOpen] = React.useState(false);
    const [options, setOptions] = React.useState<readonly Room[]>([]);
    const [loading, setLoading] = React.useState(false);
    const [allRooms, setRooms] = useState<InsightResult[]>([]);

    const handleOpen = () => {
        setOpen(true);
        (async () => {
            setLoading(true);
            await sleep(1e3); // For demo purposes.
            setLoading(false);
            const rooms: Room[] = allRooms.map((value: InsightResult) =>
                ({name: value.rooms_shortname as string, number: value.rooms_number as string}));
            setOptions([...rooms]);
        })();
    };

    const handleClose = () => {
        setOpen(false);
        setOptions([]);
    };


    useEffect(() => {
        async function fetchBuildings() {
            try {
                console.log("calling fetch to get all rooms");
                const res = await fetch(`${server}all/rooms`);
                const data: { list: InsightResult[] } = await res.json();
                console.log("got all rooms!", data.list);
                setRooms(data.list);
            } catch (err) {
                console.error("Error fetching buildings: ", err);
            }
        }

        (async () => { await fetchBuildings(); })();
    }, []);

    return (
        <Autocomplete
            sx={{ width: 300 }}
            open={open}
            onChange={(event, value) => {
                if (!value) return;
                addRoom(`${value.name}_${value.number}`);
                console.log(event);
            }}
            onOpen={handleOpen}
            onClose={handleClose}
            isOptionEqualToValue={(option, value) => `${option.name} ${option.number}` === `${value.name} ${value.number}`}
            getOptionLabel={(option) => `${option.name} ${option.number}`}
            options={options}
            loading={loading}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label="Search for a room"
                    slotProps={{
                        input: {
                            ...params.InputProps,
                            endAdornment: (
                                <React.Fragment>
                                    {loading ? <CircularProgress color="inherit" size={20} /> : null}
                                    {params.InputProps.endAdornment}
                                </React.Fragment>
                            ),
                        },
                    }}
                />
            )}
        />
    );
}