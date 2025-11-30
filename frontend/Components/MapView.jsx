"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var react_leaflet_1 = require("react-leaflet");
var leaflet_1 = require("leaflet");
require("./MapView.css");
require("leaflet/dist/leaflet.css");
var react_leaflet_cluster_1 = require("react-leaflet-cluster");
var react_1 = require("react");
var MainPage_tsx_1 = require("../MainPage.tsx");
var marker256x256_png_1 = require("../assets/marker256x256.png");
var MapView = (0, react_1.memo)(function MapView(_a) {
    var _this = this;
    var onParagraphClick = _a.onParagraphClick;
    var _b = (0, react_1.useState)([]), buildings = _b[0], setBuildings = _b[1];
    var _c = (0, react_1.useState)({}), roomsByBuilding = _c[0], setRoomsByBuilding = _c[1];
    (0, react_1.useEffect)(function () {
        function fetchBuildings() {
            return __awaiter(this, void 0, void 0, function () {
                var res, data, err_1;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            _a.trys.push([0, 3, , 4]);
                            return [4 /*yield*/, fetch("".concat(MainPage_tsx_1.server, "buildings"))];
                        case 1:
                            res = _a.sent();
                            return [4 /*yield*/, res.json()];
                        case 2:
                            data = _a.sent();
                            setBuildings(data.list);
                            return [3 /*break*/, 4];
                        case 3:
                            err_1 = _a.sent();
                            console.error("Error fetching buildings: ", err_1);
                            return [3 /*break*/, 4];
                        case 4: return [2 /*return*/];
                    }
                });
            });
        }
        (function () { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, fetchBuildings()];
                case 1:
                    _a.sent();
                    return [2 /*return*/];
            }
        }); }); })();
    }, []);
    (0, react_1.useEffect)(function () {
        if (buildings.length === 0)
            return;
        function fetchAllBuildingRooms() {
            return __awaiter(this, void 0, void 0, function () {
                var entries, err_2;
                var _this = this;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            _a.trys.push([0, 2, , 3]);
                            return [4 /*yield*/, Promise.all(buildings.map(function (b) { return __awaiter(_this, void 0, void 0, function () {
                                    var shortname, res, data;
                                    return __generator(this, function (_a) {
                                        switch (_a.label) {
                                            case 0:
                                                shortname = String(b.rooms_shortname);
                                                return [4 /*yield*/, fetch("".concat(MainPage_tsx_1.server, "buildings/rooms/").concat(shortname))];
                                            case 1:
                                                res = _a.sent();
                                                return [4 /*yield*/, res.json()];
                                            case 2:
                                                data = _a.sent();
                                                return [2 /*return*/, [shortname, data.list]];
                                        }
                                    });
                                }); }))];
                        case 1:
                            entries = _a.sent();
                            setRoomsByBuilding(Object.fromEntries(entries));
                            return [3 /*break*/, 3];
                        case 2:
                            err_2 = _a.sent();
                            console.error("Error fetching rooms for building room info: ", err_2);
                            return [3 /*break*/, 3];
                        case 3: return [2 /*return*/];
                    }
                });
            });
        }
        (function () { return __awaiter(_this, void 0, void 0, function () { return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, fetchAllBuildingRooms()];
                case 1:
                    _a.sent();
                    return [2 /*return*/];
            }
        }); }); })();
    }, [buildings]);
    var finalBuildings = (0, react_1.useMemo)(function () {
        return buildings.map(function (building) {
            var _a;
            var newBuilding = {};
            var keys = Object.keys(building);
            for (var _i = 0, keys_1 = keys; _i < keys_1.length; _i++) {
                var key = keys_1[_i];
                newBuilding[key] = building[key];
            }
            newBuilding["rooms"] = (_a = roomsByBuilding[building.rooms_shortname]) !== null && _a !== void 0 ? _a : [];
            return newBuilding;
        });
    }, [buildings, roomsByBuilding]);
    var customIcon = new leaflet_1.Icon({ iconUrl: marker256x256_png_1.default, iconSize: [32, 32] });
    var markers = (0, react_1.useMemo)(function () {
        return finalBuildings.map(function (marker) { return (<react_leaflet_1.Marker position={[marker.rooms_lat, marker.rooms_lon]} key={marker.rooms_shortname} icon={customIcon}>
                <react_leaflet_1.Popup>
                    <div className="popUpContainerTitle">
                        <p>{"" + marker.rooms_fullname + " (" + marker.rooms_shortname + ")"}</p>
                        <p className="addressText">{marker.rooms_address}</p>
                    </div>
                    <div className="popUpContainerRooms">
                        {marker.rooms.map(function (info) {
                return (<p className="roomLink" key={info.rooms_name} onClick={function () { return onParagraphClick(info.rooms_name); }}>Room {info.rooms_number}</p>);
            })}
                    </div>
                </react_leaflet_1.Popup>
            </react_leaflet_1.Marker>); });
    }, [finalBuildings, onParagraphClick]);
    var createCustomClustorIcon = function (cluster) {
        return new leaflet_1.DivIcon({
            html: "<div>".concat(cluster.getChildCount(), "</div>"),
            className: "custom-marker-cluster",
            iconSize: (0, leaflet_1.point)(33, 33, true)
        });
    };
    return (<>
            <div className='Map'>
                <react_leaflet_1.MapContainer center={[49.2645, -123.25]} zoom={16}>
                    <react_leaflet_1.TileLayer attribution='<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
                    <react_leaflet_cluster_1.default chunkedLoading iconCreateFunction={createCustomClustorIcon}>
                        {markers}
                    </react_leaflet_cluster_1.default>
                </react_leaflet_1.MapContainer>
            </div>
        </>);
});
exports.default = MapView;
